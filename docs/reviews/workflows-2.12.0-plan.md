# aidlc-workflows v2.12.0 の変更と Andon の実装・検証

2026-12-15　[対応 PR #20](https://github.com/otomatty/andon-for-aidlc/pull/20) の比較元は Andon 0.5.11（[bbabc9a](https://github.com/otomatty/andon-for-aidlc/commit/bbabc9a99455322aa4a1728bc9f7bb81ba080e23)）。拡張機能の版はマージ時に決まるため、この PR では変更していない。

## 結論

**v2.12.0 では 1 つの計画を複数チームが複数リポジトリにまたがって実装できる。** 影響が大きいのは、State Version 8 と 9 の共存、Unit の `repos`、ローカルファイルの移動、セットアップが書くファイルと CLI の成功条件の変更。単純に版番号を上げると、更新スクリプトが停止し、Unit の進捗やプラグインの反映結果にも誤表示が残る。

**導入先・同梱物・Doctor の対応版を 2.12.0 に揃えた。** 3 OS の実採取 27 ケースをアプリから解析し、判定と集計が期待値に一致した。 [公式リリースの日本語版](../overview/ja/releases/2.12.0.md) と [チーム作業ガイド](../guide/ja/workshop-mode.md) を併せて参照。

| 項目 | 実装したこと | 検証または残件 |
| --- | --- | --- |
| 読み取り | State Version 8 と 9、Unit の対象リポジトリ、個別の作業記録、利用量台帳に対応 | 公式実装と Unit 計画・一覧・再開先を照合 |
| 導入・同期 | 公式の両シェル、GUI の導入先、文書・索引、マップ、管理ブロック、プロジェクトの固定を 2.12.0 に更新 | コピー版とネイティブ版の起動判定を共通化。VSIX を生成して Linux の実拡張ホストで検証 |
| チームの進捗 | ステージ一覧と MCP に、手元の記録に基づく進捗であることを表示 | 全員のマージ状況は `/aidlc team-board` で確認。Andon はリモートを取得しない |
| Doctor | 依存差分 82 ファイルと採取結果の承認後に[契約と証跡を登録](#doctor-契約の確認と登録) | 診断 1,767 件を解析。未対応の判定、未訳、上流との差分はいずれも 0 件 |

**利用中のチームへの注意**　新方式のチーム作業を開始する前に、記録を開く全員の PC と CI を 2.12 以上にそろえる。1 人で進める場合も、Unit に `repos` を明示した計画を承認すると 9 になり得る。固定ファイルを戻しても記録は 8 に戻らない。Andon 0.5.11 の導入先は 2.11.5。今回の変更を含む版の導入後、プロジェクトの固定バージョンと各ツールの表示を確認する。

## 調査範囲と根拠

- 比較元は [更新前の manifest](https://github.com/otomatty/andon-for-aidlc/blob/bbabc9a99455322aa4a1728bc9f7bb81ba080e23/docs/official-docs.manifest.json) が指す [v2.11.5](https://github.com/awslabs/aidlc-workflows/blob/30d674ed196c7051222130ce344bf513c82eff2b/CHANGELOG.md) の `30d674ed196c7051222130ce344bf513c82eff2b`。
- 比較先は [今回の manifest](../official-docs.manifest.json) に固定した [公式 v2.12.0](https://github.com/awslabs/aidlc-workflows/releases/tag/v2.12.0)（[変更履歴](https://github.com/awslabs/aidlc-workflows/blob/a278ff752ef08068e491adaebd191767e4e203d9/CHANGELOG.md#L4-L135) の日付は 2026-12-09）の `a278ff752ef08068e491adaebd191767e4e203d9`。プレビュー版や調査日の main は対象に含めていない。
- 両タグから片側だけに到達可能なコミットは旧 1、新 158。分岐点からの差分には比較元だけの変更が反映されないため、両端のツリーを `git diff v2.11.5 v2.12.0` で直接比較した。760 ファイル、112,113 行追加、13,272 行削除。うち `core/tools` 83、`docs` 57、`harness` 58、`tests` 504 ファイル。ファイル数は変更の規模を示し、Andon の改修数とは一致しない。
- 公式ソースから 7 種の配布物を生成し、`bun scripts/package.ts --check` で確認。Andon の `.claude`・`.cursor`、reader、API、拡張、メンテナンススクリプトと照合した。基本 33 ステージと 14 エージェントを維持。標準グラフの差は `intent-capture.condition` の文言が「すべてのワークフロー」から「Ideation を実行するスコープ」に変わった点。標準 11 スコープの実行表とモデル料金データに差はなかった。Andon 固有の `prd-implementation` を含めると説明文は 12 件。そのうち `classic` と `enterprise` の英語本文に変更がある。

## どこが変わったか

### 1. Unit の担当・配布・マージ

[チーム作業の変更](https://github.com/awslabs/aidlc-workflows/blob/a278ff752ef08068e491adaebd191767e4e203d9/CHANGELOG.md#L16-L29) により、リードは `aidlc unit share --plan` で計画を共有し、担当側は `aidlc unit take` で引き取り、実装と承認後に `aidlc unit push` で送付する。通常のコードレビューとマージは各リポジトリで行う。リード側は反映を確認して Build and Test に進む。従来のチーム作業には旧方式が残る。

- 新方式の計画は `refs/aidlc/plans/<intent-id8>`、担当記録は `refs/aidlc/claims/<intent-id8>/<unit>`。専用の参照をホストが拒否する場合はブランチに退避する。従来の `claim/` ブランチだけを見ても、全チームの状況は分からない。`unit share` は終了コード 0 でも `shared: false` と `notice` を返し得る。
- チームが引き取った Unit の構築では、スペースの `intents.json` ではなく各ディレクトリの `aidlc-intent.json` に登録行を置く。同時に引き取る人同士が同じファイルを書き換えずに済む。[上流の読み取り処理](https://github.com/awslabs/aidlc-workflows/blob/a278ff752ef08068e491adaebd191767e4e203d9/core/tools/aidlc-record-core.ts#L248-L356) は共有一覧、競合時の両側、そこにない個別記録を合わせる。
- [状態の定義](https://github.com/awslabs/aidlc-workflows/blob/a278ff752ef08068e491adaebd191767e4e203d9/core/tools/aidlc-state-upgrade.ts#L37-L58) では通常の `CURRENT_STATE_VERSION` が 8 のまま、`TEAM_STATE_VERSION` が 9。新規のリモートまたは複数リポジトリのチーム作業に加え、1 つでも `repos:` を明記した Unit 計画の承認で 9 になる。空の `repos: []` も該当する。9 からチーム作業中と推測してはいけない。旧 7 の移行は上流に任せる。
- [Unit の定義](https://github.com/awslabs/aidlc-workflows/blob/a278ff752ef08068e491adaebd191767e4e203d9/core/tools/aidlc-unit-dag.ts) で `depends_on` が依存する Unit、`repos` が担当しそうなリポジトリのリストになった。例えば次の `billing` は Unit ではない。旧パーサーはこの記法で進捗が取れなくなる。

```yaml
units:
  - name: api
    repos:
      - billing
  - name: web
    depends_on: [api]
    repos: [storefront]
```

- 共有の `aidlc/repos.json`、個人別の `aidlc/repos.local.json` を使う。従来のルートの `repos.json` も読める。`path` はプロジェクト外にも置ける。`org` からの URL 補完は廃止され、クローンに必要な `url` がなければ `system workspace-sync` は終了コード 2。Andon は計画に書かれたパスをたどって別の作業ディレクトリを読まない。

### 2. 更新とローカルファイル

[スクリプト互換性の注意 15 項目](https://github.com/awslabs/aidlc-workflows/blob/a278ff752ef08068e491adaebd191767e4e203d9/CHANGELOG.md#L119-L135) のうち、Andon が直接使うものを中心に整理した。

| 変更 | Andon への影響 |
| --- | --- |
| [実行用データの移動](https://github.com/awslabs/aidlc-workflows/blob/a278ff752ef08068e491adaebd191767e4e203d9/core/tools/aidlc-runtime-paths.ts#L1278-L1460) | 主な保存先は `aidlc/.aidlc-engine/`。セッション、Unit の一時情報、クローン識別子、`active-memory/`、依頼文が移る。各作業記録に従来からある `<record>/.aidlc-engine/` とは別。利用量台帳は `sessions/usage-ledger.json` へ移るが形式は引き続き 3 |
| 移動の例外 | `aidlc/.aidlc-sessions/pin-target` は従来どおり。`aidlc/active-space` と各 Space の `intents/active-intent` も維持。異なる版に固定したプロジェクトや古い include を考慮し、新旧が共存しても台帳を合算しない |
| native の更新・修復 | 固定していない旧構成では、更新後の初回チャットでプロジェクト設定を更新し得る。無人実行も対象。壊れた配布物を復元して `repaired: true` と終了コード 0 になる場合がある。実行ファイル自体の欠落や Windows のロックには別の失敗が残る |
| `aidlc config` | Claude Code、Codex CLI、Cursor、opencode、GitHub Copilot は `.gitattributes` の先頭に管理ブロックを生成。Kiro 2 種を含む全種で `.gitignore` に `repos.local.json` を追加。導入候補のファイル検査と、既存のチーム設定を残す処理の両方に影響する |
| コピー版の Bun 起動 | 配布物の `--config=<tools>/aidlc-bunfig.toml --no-env-file` を付ける。作業場所にある Bun 設定による起動時の処理や `.env` 読み込みに依存しない |
| プラグインと Doctor | `core@<範囲>` に合わないプラグインは組み込みが保留される。再同期では終了コードとメッセージだけで判断できない。新しいテンプレートの扱い、未反映のルール、Kiro、利用モデル、設定の保存先などで診断が変わる。警告のみなら終了コード 0 の場合もある |

### 3. 運用・監査・ガイド

- アーカイブした Intent の `intent delete` が追加された。新しい Intent や Space の `delete` は予約語。アクセント付き文字の正規化と Windows のデバイス名の拒否など、名前の扱いも変わる。既存フォルダーを Andon がリネームする必要はない。
- 推奨回答の継続指定、質問ファイルを直接編集したときの回答保持、スキップで影響を受ける後続作業の案内を改善。並列ビルド中のステージ済み変更の保護、別クローンでの進捗、レビュー記録時の無視対象の扱いにも修正がある。
- [監査イベントの定義](https://github.com/awslabs/aidlc-workflows/blob/a278ff752ef08068e491adaebd191767e4e203d9/core/tools/aidlc-audit.ts) の `VALID_EVENT_TYPES` は 134 種から 145 種へ増えた。追加 11、削除 0。[Unit の分担と受け渡し](https://github.com/awslabs/aidlc-workflows/blob/a278ff752ef08068e491adaebd191767e4e203d9/core/tools/aidlc-unit-teams.ts) は `UNITS_ASSIGNED`、`UNIT_TAKEN_IN`、`UNIT_PUSHED`、`UNIT_CHANGE_REQUESTED`、`UNIT_SENT_BACK`、`UNIT_MERGE_TAKEN_BACK`。リードの設定は `LEAD_HERE_SET`、`LEAD_SIGN_OFF_SET`。そのほかに `ASKED_CHANGE_ALLOWED`、`SHARED_INPUT_AMENDED`、`INTENT_DELETED` が増えた。
- 既存の [`UNIT_MERGED`](https://github.com/awslabs/aidlc-workflows/blob/a278ff752ef08068e491adaebd191767e4e203d9/core/tools/aidlc-unit.ts#L16439) は `Built By`、`Merged In`、`Attempt Generation` を伴い得る。差し戻し後の前回のマージを今回の完了に数えないようにする。
- Kiro の CLI と IDE、Codex CLI 0.166.0 以降の別ディレクトリでの動作、opencode 2.3 以降の補助エージェント待機に変更がある。新しい [Interactive Composer](https://github.com/awslabs/aidlc-workflows/blob/a278ff752ef08068e491adaebd191767e4e203d9/docs/guide/05-1-interactive-composer.md) は静的な Markdown に加えてブラウザー用の資産を使う。

## Andon で確認した問題と修正

### 自動同期が止まった理由

[2026-12-14 の定期実行](https://github.com/otomatty/andon-for-aidlc/actions/runs/49203555340) では次の 2 件が独立して発生した。

1. Linux、macOS、Windows の採取は完了したが、診断の検査で 82 ファイルの依存差分と、新しい `active-memory` のパスを含む未訳 1 件を検出した。3 OS のジョブは失敗した。
2. `CURRENT_STATE_VERSION` の定義が `aidlc-lib.ts` から `aidlc-state-upgrade.ts` に移り、同期処理が `State Version changed to null`、検査が `Claude engine State Version is missing` と報告した。[ワークフロー](../../.github/workflows/aidlc-workflows-update.yml) には `continue-on-error` があるため、prepare の成功表示だけでは内部の検査結果を判断できない。publish はスキップされた。失敗した先行ジョブに対する暗黙の成功条件が影響した可能性があり、実行履歴だけで直接の原因は断定していない。

### 同期後のテストで分かったこと

- `classic` の Swarm による Unit のレビューと、`enterprise` と `feature` の既定設定の違いが追記された。既存の訳は原文が一致したときだけ表示するため、更新直後は 2 件の日本語が表示されなくなった。両版の原文に対応する訳を追加し、チームの編集やプラグインに誤って既定の訳を表示しないことも確認した。
- プラグインの結合テストが追跡済みファイルしかコピーせず、同期直後の `aidlc-answer-mode.ts` など 5 ファイルを取りこぼした。カタログ生成と同じ `harnessFiles` にそろえた。コミット前の候補でも実エンジンでの導入・無効化・再有効化・失敗時の復元をテストできる。

### 今回の実装

| 箇所 | 変更と回帰防止 |
| --- | --- |
| [更新処理の版検出](../../scripts/lib/workflows-pin.ts) | 新旧の定数定義を共通関数でテキストとして読む。新形式では 8 と 9 の両方を取得する。定数の欠落、両シェルの食い違い、reader 未対応の新形式を検出する |
| [State の解析](../../packages/reader-core/src/parse/state.ts)・[復帰案内](../../packages/reader-core/src/version/gate.ts) | 通常版 8 を保ち、8 と 9 を受理。先頭ゼロを付けた値や未知の 10 は拒否する。9 の記録を含むプロジェクトには 2.11.x への復帰コマンドを表示しない。エンジンの実行版とプロジェクトの固定が一致する場合の 2.12 の挙動も反映 |
| [Unit の解析](../../packages/reader-core/src/parse/unit-dag.ts) | 進捗とレビューで重複していた YAML の読み取りを共通化。`repos` と `depends_on` を区別し、依存段階ごとに名前順で並べる。各段階で残り全件を調べ直す処理を廃止。書きかけのリストやコードブロックではレビューの鮮度を断定しない |
| [ステージ一覧](../../packages/dashboard/src/features/home/components/StageRail.tsx)・[MCP の進捗](../../packages/mcp-server/src/tools/status.ts) | `Unit Ownership` が `team` の場合、または 9 の記録に値のある `Home Location` か `Unit Build` がある場合だけ、手元の進捗であることとチームボードの使い方を案内。場所や URL は渡さず、承認ゲートの判定は変えない |
| [Intent の照合](../../packages/reader-core/src/intents/order.ts) | モデル設定、レビュー、導入時の案内で重複していた照合規則を共通化。保存した `dirName` を優先し、旧記録は `slug` と UUID 末尾を両方照合。既存の一括索引と同じ結果になることを確認。アーカイブ済みの作業を導入時に進行中と案内しない |
| [作業記録](../../packages/reader-core/src/intents/registry.ts)・[再開先](../../packages/reader-core/src/intents/resolve.ts) | 共有一覧にない Unit の個別記録を、状態ファイルのある実ディレクトリから読み、UUID とディレクトリ名で共有一覧を優先する。BOM、コメント、末尾カンマ、Git の競合を扱い、diff3 の基底を除く。自動再開からアーカイブ済みの作業を除き、明示選択と履歴表示は残す。使用量・担当モデル・導入とプラグインの案内で同じ処理を使い、記録変更時は再取得する。レビューは複数リポジトリや壊れた入力を保留する |
| [スコープの説明](../../packages/dashboard/src/features/customization/utils/scope-description.ts) | 版が異なる原文と訳を組にして管理し、改行をそろえた本文全体の一致で表示する。正式な文書ミラーとは別にカスタマイズ画面が使うデータ |
| [利用量の読み取り](../../packages/reader-core/src/effectiveness/usage-ledger.ts) | 効果測定とモデル設定が同じ台帳を選ぶ。新ファイルがない場合や旧安定版に固定している場合は旧パスを使用。新ファイルが壊れている、読めない、範囲外を指す場合は古い数字で補わない |
| [台帳の監視](../../packages/reader-core/src/watch/watcher.ts)・[通知](../../packages/api-core/src/push.ts) | 新旧 2 ファイルを対象に、内容や保存先を含まない `usage-changed` を配信。[効果測定](../../packages/dashboard/src/features/effectiveness/EffectivenessPage.tsx)と[ステージ別の担当モデル](../../packages/dashboard/src/features/home/components/StageModelsRail.tsx)を再取得する。レビュー判定の再計算や所要時間のポーリングの再起動は行わない |
| [インストール方式の判定](../../packages/reader-core/src/version/harness.ts) | 実拡張ホストで、設定済みのコピー版がセットアップに戻る現象を再現。両方式に同じ版のスタンプが付くため、公式の起動定義と必要な通常ファイルを合わせて照合し、画面・導入・更新・Space・MCP で同じ判定を使う。機械上のネイティブ版が見つからないことだけでコピー版を実行しない |
| [コピー版の起動](../../packages/api-core/src/bun-launch.ts) | カスタマイズ、Space、preflight で起動オプションを共通化。旧版にも `--no-env-file` を付ける。同梱設定がある場合だけその設定を指定し、リンクなど不適切な形の設定を拒否 |
| [導入と修復](../../packages/vscode-extension/src/native-harness-merge.ts) | `aidlc/.aidlc-engine/` の実行データを取り込まない。`.gitattributes` は管理ブロックだけをチーム規則より前に置き、BOM・改行と既存規則を保持。Git による LF / CRLF の違いは管理ブロックの照合で許容する。編集済み、不正な区切り、非 UTF-8 などの任意ファイルはそのまま残す。[共有設定の一覧](../../packages/vscode-extension/src/native-root-config.ts) を導入・修復・変更表示で共通化 |
| [プラグインの反映確認](../../packages/vscode-extension/src/plugin-sync-result.ts)・[Doctor](../../packages/vscode-extension/src/doctor-messages-ja.ts) | 毎回返る `data.held` から保留を検出。個別操作は対象プラグインを区別し、成功と誤認しないよう理由を表示。新旧のパス、Bun 設定、ルールやモデルの診断と対処文を翻訳。既知の修復方法に限定した判定を維持 |

### 上流更新と分けて確認したこと

- 初回調査時の依存監査と VSIX 生成の問題は、比較元に取り込まれた [#15](https://github.com/otomatty/andon-for-aidlc/pull/15) と [#16](https://github.com/otomatty/andon-for-aidlc/pull/16) で解消済み。この PR は依存の追加や更新を含まない。拡張の最低対応版と開発用の型の整合を[回帰テスト](../../packages/vscode-extension/tests/bundle-load.test.ts)に残した。
- [開始画面](../../packages/dashboard/src/shell/now-strip/PreflightWizard.test.tsx) では API の結果表示を、[ダッシュボード起動時](../../packages/dashboard/src/app/App.test.tsx) にはステージ一覧の現在位置を待って検査する。画面の実装やタイムアウト値は変更していない。

## 検証と限界

環境は Linux、Bun 1.4.4、Node.js 24.22.3。同期直前の互換性修正（[9c95149](https://github.com/otomatty/andon-for-aidlc/commit/9c95149)、導入先 2.11.5）では `bun run check` が通った。280 ファイル、5,187 件成功、Windows 専用 1 件対象外。行カバレッジ 93.06%、分岐 85.54%。**以下の 2.12.0 の出荷判定とは別の結果**である。

### 2.12.0 の互換性検証

Doctor 契約の登録と復元案内の修正後に `bun run package:extension` で検証用 VSIX（0.5.11、728 ファイル、11.58 MB）を生成した。ZIP の CRC、起動ファイル、9 コマンド、拡張と MCP の個別記録読み取りを確認した。同梱した文書索引（513 項目）・マニフェスト・Doctor レジストリとリポジトリ上のファイルはバイト単位で一致した。

| 確認 | 結果 |
| --- | --- |
| Unit 計画の差分テスト | 公式の `parseBoltDag` と進捗側を 6,731 通り比較し差異 0。受理 2,309、拒否 4,422。引用符、改行、配列・ブロック、同名、循環、未知の kind を含む。レビュー側は不完全な入力 4 通りで意図的に保留。長さ 5,000 の依存チェーンも回帰テストに追加 |
| 作業一覧・再開先 | 共有一覧の 14 パターン、個別記録 6 パターン、状態ファイルのあるフォルダー構成 8 パターンを組み合わせた。`readIntentRegistry` と 672 通り、`activeIntent` と 2,520 通り、コメント・改行・引用符・不正な文字列などを含む `registryList` と 1,600 通りを比較し差異 0。状態ファイルのないディレクトリまで含めた比較ではない |
| 公式の Doctor 採取物 | 上記 CI の [Linux](https://github.com/otomatty/andon-for-aidlc/actions/runs/49203555340/artifacts/16713752513)、[macOS](https://github.com/otomatty/andon-for-aidlc/actions/runs/49203555340/artifacts/16713279446)、[Windows](https://github.com/otomatty/andon-for-aidlc/actions/runs/49203555340/artifacts/16713537628) 各 9 ケースを再検査。公式コミットから計算した 136 個の指紋と各採取物の内容が一致。修正後は各 OS とも Blocking 0、未訳 0、Review 82。判定対象外の診断を網羅したとは言えない |
| Doctor の依存差分 | 前契約 133 ファイルのうち変更 79、不変 54、削除 0。追加は `aidlc-answer-mode.ts`、`aidlc-unit-teams.ts`、`aidlc-workspace-repos.ts`。依存の変更は 3 OS 共通なので 82 ファイルとして数えた |
| 2.11.5 との診断比較 | 3 OS の同じ 27 ケースで `expected.json` の診断 1,767 件を順番に照合。1,668 件は同一、69 件は版番号だけ、27 件は `active-memory` の保存先、3 件はコピー版 Claude の更新確認コマンドと版番号が変化。全ケースで件数、判定、終了コードに差はなかった |
| Linux での設定生成・取り込み | 公式ソースからビルドした 2.12.0 で、隔離したプロジェクトに 7 種の設定を生成。Andon の取り込みと再適用を別工程で確認。5 種が属性ブロックを持ち、Kiro 2 種にはない。チーム規則・BOM・CRLF を保持し、実行データを持ち込まなかった |
| Linux のコピー版 | 7 種で `doctor` を実行し、全 423 行の診断を解析。未解析・未訳とも 0。ホスト未導入等による警告を含み、実エディター上で機能したことを示す試験ではない |
| プラグインの保留 | 一時コピーのプラグインに `core@>=3.0.0` を指定して 2 回同期。両方とも終了コード 0。2 回目に `newlyHeld` が空になっても `held` から理由を取得できた |
| 公式配布物 | 7 種の配布物を再生成し、2.12.0 を同期。Cursor のガードと両シェルの Windows 監査追記の計 3 箇所に既存パッチを再適用。公式配布物との照合、版の一括反映検査、文書索引、プラグイン検査・カタログを確認 |
| チーム作業と個人作業 | 旧チーム、リード、引き取り側、個人の 9、空欄や重複行を分けた。保存先を返さないことと、Unit 順・ステージ順の両表示と MCP の案内を確認 |
| 台帳の更新通知 | 実ファイルの作成、旧パスからの移動、更新、削除を検査。隣接する一時ファイルを無視し、切り替え前の作業の通知は配信しない。画面ではモデルと効果測定が台帳の変更だけで更新されることを確認 |
| 文書と設定 | 公式の英語文書は新規 2、変更 54、同一 342。変更のうち日本語版がある 53 ページと新規 2 ページの日本語を更新。全版の `overview/changelog.md` は従来どおり英語。独自 3 ページの日英を更新し、関連する 2 ページの日本語の参照も修正。人による翻訳承認のハッシュは追加していない。ステージ、エージェント、変更された 3 成果物の説明、`repos.local.json` の除外、生成ファイル属性と LF 指定を確認 |
| 日本語のリンクと表 | アプリのリンク解決処理と索引で日本語版の内部リンク 1,417 件（うち見出し 482 件）を照合、未解決 0。変更した表の列区切りを確認。リリース記事は 13 節・82 項目・コード表記 233 件。Composer はオフライン用の手順と公式ページへのリンクを掲載し、[公開処理の成功](https://github.com/awslabs/aidlc-workflows/actions/runs/48110376828)を確認。外部ページの画面操作は未確認 |
| Space 切り替え | 7 種の公式コピー版を Andon の Space API から `team-b`、`default` の順で切り替え、カーソルと `aidlc/.aidlc-engine/active-memory/` の内容を確認 |

### 実際の拡張ホストでの確認

Linux 版 VS Code 1.100.3 の隔離したプロファイルに検証用 VSIX をインストールした。公式のコピー版と公式ソースからビルドしたネイティブ版の両方で、Claude Code、Cursor、Codex、GitHub Copilot、Kiro CLI (V2)、Kiro、opencode 向けプロジェクトを `aidlc config` で用意した。**14 構成すべてで拡張機能の有効化、9 コマンドの登録、次の 5 操作のパネル起動を確認した。**

| 操作 | 確認した表示先 |
| --- | --- |
| `andon.open` | Andon ダッシュボード。設定済みのコピー版で再びセットアップに戻る不具合を修正 |
| `andon.showWhatsNew`、`andon.openPlugins` | それぞれ新しいダッシュボードパネル |
| `andon.updateWorkflows` | AI-DLC の更新パネル |
| `andon.setup` | Andon セットアップパネル |

確認したのは VS Code の拡張ホスト上のパネル種別と数。各ツールのアプリ本体の動作、Webview 内の全表示、ウィザードでの新規導入や更新の完了、修復・復帰操作、Windows 固有の昇格起動はこの試験の範囲外。プラグインの保留と Space 切り替えは別途、上の CLI・API 試験で確認した。

### 上流との差分

`check-workflows-drift` は調査用。修正前は定数の抽出で中断した。修正後は次の結果になる。

| 2.12.0 と比較した状態 | Blocking | Findings | 見方 |
| --- | ---: | ---: | --- |
| 定数の抽出だけ直した段階 | 1 | 6 | State Version 9 が reader の許容範囲外 |
| 同期前の互換性修正 | 0 | 5 | 導入先、Doctor、README、AGENTS、sourceVersion は 2.11.5 |
| 2.12.0 への同期直後 | 0 | 1 | `doctor-version-unsupported`。契約の登録前に未対応と判定されることを確認 |
| [契約登録後](https://github.com/otomatty/andon-for-aidlc/commit/e3fad444dc39cef7c3db03e5a51e967fceca24f3) | 0 | 0 | `drift=false`。オフライン互換性検査でも対象 SHA、版、証跡が一致 |

### 2.12.0 の全体検査

[PR の全体検査](https://github.com/otomatty/andon-for-aidlc/actions/runs/49514698318)は Windows・macOS・Linux で成功した。`bun run check` は lint、整形、型、文書索引、プラグイン、互換性検査、カバレッジ付きテスト、監査ファイル検査、依存監査まで通過。依存監査は 650 パッケージで指摘 0 件。`plugins/focus` の compose フックをビルド時に補う既存の警告が 1 件あり、2 回の組み込み結果は一致した。

登録前に失敗・停止したのは、Doctor 候補・証跡の検査と更新後の診断を検証する 4 ファイル。契約を登録した後はすべて通過した。CI ではさらに次の 2 点を修正した。

- [Windows での台帳の読み取り](https://github.com/otomatty/andon-for-aidlc/commit/1e76180ad2fc60b0121f5bd6f900a4f9c2e8635f)では、`aidlc/.aidlc-engine` または `sessions` がファイルでも、その下の台帳を探すと `ENOENT` が返ることがある。両ディレクトリを確認し、アクセスできないときは警告を返して古い集計を表示しない。移行前で新しいディレクトリが空のケースも検証した。
- [macOS での起動テスト](https://github.com/otomatty/andon-for-aidlc/commit/e0cff91ca6110854ebddaaa77f5c4e4e74b1cb03)は、ヘッダーが先に描画された場合でも、現在位置の表示を待って `aria-current` を確認する。

検査対象の版の差し替え、テストの除外、仮の契約登録は行っていない。`git diff --check` では公式生成物の `.claude/tools/aidlc-workspace-doctor.ts` と `.cursor/tools/aidlc-workspace-doctor.ts` の最終空行のみ指摘される。公式配布物とバイト単位で照合するためそのままにした。

## Doctor 契約の確認と登録

[レビューの指摘](https://github.com/otomatty/andon-for-aidlc/pull/20#discussion_r4926289775)を、CI の標準出力・標準エラー・終了コードを使って再現した。形式を直接指定する `parseDoctorFormat` は登録前から解析できたが、アプリの `parseDoctorOutput` は 2.12.0 の契約がないため全 27 ケースで `unavailable` を返した。登録後は 27 ケースすべてで判定、件数、各診断が期待値と一致し、診断 1,767 件に未解析行も未訳もなかった。異常を含む試験では正しく失敗を返す。

- [PR の再採取](https://github.com/otomatty/andon-for-aidlc/actions/runs/49497029701)の [Linux](https://github.com/otomatty/andon-for-aidlc/actions/runs/49497029701/artifacts/16858306654)、[macOS](https://github.com/otomatty/andon-for-aidlc/actions/runs/49497029701/artifacts/16859080369)、[Windows](https://github.com/otomatty/andon-for-aidlc/actions/runs/49497029701/artifacts/16858875493) は各 ZIP の SHA-256 を照合した。定期実行と比べて標準出力・標準エラー・期待値の 81 ファイルと `candidate.json` 3 件はバイト単位で一致した。変わったのは各 OS の検査レポートだけだった。
- [登録済みリポジトリの診断](https://github.com/awslabs/aidlc-workflows/blob/a278ff752ef08068e491adaebd191767e4e203d9/core/tools/aidlc-utility.ts#L4224-L4269) と [個人用設定の診断](https://github.com/awslabs/aidlc-workflows/blob/a278ff752ef08068e491adaebd191767e4e203d9/core/tools/aidlc-workspace-doctor.ts#L380-L397) を 11 通りの設定で実行した。診断・対処文 18 種類のうち未訳だった 16 種類を翻訳した。他の PC のパスにクローンする案内を追加しないこと、個人設定に未知の説明が混ざる場合は原文を残すことを[回帰テスト](../../packages/vscode-extension/tests/doctor-messages-ja.test.ts)で確認する。

1. [保守手順](../maintenance/workflows-compatibility-design.md#出力に現れない変更も検出する)に従い、2.11.5 との差分と [PR で採取した 3 OS 分の記録](https://github.com/otomatty/andon-for-aidlc/actions/runs/49510913326)について承認を受けた。`core/tools` の差分 83 件のうち版定数の値だけの変更を除くと、指紋の変更は 82 件（変更 79、追加 3）。
2. [登録手順](../maintenance/release-and-sync.md#手元での採取と更新候補)に沿って、`record-doctor-candidate.ts` に `--all-platforms --accept-dependency-review 2.11.5` を指定した。[e3fad44](https://github.com/otomatty/andon-for-aidlc/commit/e3fad444dc39cef7c3db03e5a51e967fceca24f3) で[契約](../../packages/vscode-extension/data/doctor-compatibility.json)に公式コミット、136 ファイルの指紋、比較元と差分件数を記録し、[実採取 27 ケース](../../packages/vscode-extension/tests/fixtures/doctor/captured/2.12.0)を登録した。
3. [3 OS での再採取](https://github.com/otomatty/andon-for-aidlc/actions/runs/49514698319)とオフライン検査で一致を確認した。今後も登録済みの版だけを解析し、未登録の版には未対応であることを表示する。

### 診断と修復後の確認

Linux で公式チェックサムに一致する 2.12.0 の実行ファイルとランタイムを隔離環境に導入した。7 種のプロジェクトで [Andon の再診断処理](../../packages/vscode-extension/src/workflows-diagnose.ts) を実行し、計 472 件の診断、更新画面用 HTML の集計表示、修復待ちの解除を確認した。各ホストの CLI 未導入などによる警告を含み、未訳と未解析は 0 件だった。

Claude Code と Cursor を併用する別の一時プロジェクトでは、両方の設定と固定版が 2.11.5 の状態から [Andon の更新処理](../../packages/vscode-extension/src/workflows-update.ts)を実行した。PC に 2.11.5 と 2.12.0 のランタイムを配置して検証した。

- 両ツールと `.aidlc-version` が 2.12.0 に揃い、`.gitattributes` と `.gitignore` にあったチーム独自の規則がそれぞれ 1 回ずつ残った。更新中の修復待ちは最終診断後に解除された。
- [モデル設定の診断](../../packages/vscode-extension/src/doctor-messages-ja.ts)は、保存済みのポリシー、未設定のツール、セッションから引き継ぐ設定を区別した。再試験では Cursor 71 件と Claude Code 73 件の診断に未解析・未訳がなかった。上流のツール名と `sessionModelsDetail` を組み合わせた 595 通りでも、名前が残り、未知の説明を含む行は翻訳対象外になることを確認した。

Claude Code 用の一時プロジェクトで `.claude/settings.json` を空のオブジェクトにすると、ネイティブ版は 5 件の問題を検出して修復待ちを維持した。`aidlc config --harness claude --yes` でフックを復元し、再診断で問題が 0 件になり、修復待ちが解除された。コピー版でも Bun からコピー元を指定して復元し、問題が 4 件から 0 件になった。[復元コマンドと独自のフックを残す案内](https://github.com/otomatty/andon-for-aidlc/commit/d30e88b)を両方式で翻訳し、未知の説明は原文に戻す。

## 次のリファクタリングの優先順位

### 誤表示を防ぐ改善

| 優先箇所 | 調査結果 | 次の実装と確認方法 |
| --- | --- | --- |
| [Unit 進捗](../../packages/reader-core/src/tree/unit-walk.ts) と監査 | 手元の記録に基づくことを明示した。ライフサイクルやゲートから算出する数値は、公式ボードが集計するマージ状況と意味が異なる | 全体を表示するなら別の集計として設計する。2 リポジトリ中 1 件のマージ、再割り当て、差し戻し、取り消し、別試行の順不同の記録を分ける。外部アクセスの範囲は利用者に明示する |
| [レビュー鮮度](../../packages/reader-core/src/tree/review-freshness.ts) と[変更監視](../../packages/reader-core/src/watch/watcher.ts) | 複数のソースを示す記録や checkout 情報がある場合は現在も判定を保留する。上流には無視対象だけが変わった場合のレビュー記録処理が追加された。単一ルートの指紋と固定除外だけでは同値を保証できない | ソース境界、無視対象、監視対象を同じ判定から導く。上流と同じテスト入力で比較し、無視対象だけの変更、追跡中のファイル、個人設定の変更、削除後の通知を区別する。外部リポジトリを無条件には監視しない |
| [台帳の更新](../../packages/reader-core/src/effectiveness/usage-ledger.ts) | 表示対象の作業を監視している間の新旧台帳の更新通知を確認した | 監視対象の Intent がない場合や接続断をまたいだ更新は、画面を開き直したときや再接続時の再取得と合わせて実拡張ホストで確認する |
| [定期同期](../../.github/workflows/aidlc-workflows-update.yml) | 途中の検査失敗と prepare の終了状態に差がある | 採取失敗、未承認、未訳、生成失敗を分けてジョブの要約に出す。確認用 Draft PR を残す方針なら、先行ジョブ失敗時とキャンセル時を分けて条件をテストする。出荷ゲートと書き込み権限は維持する |

### 重複の削減と継続課題

- [作業中の Intent の選択](../../packages/reader-core/src/intents/resolve.ts)では、アーカイブ済みの作業の自動選択を防いだ。次は、状態ファイルを欠いた作成途中のフォルダーを一覧に残すことと再開先に選べることを分離し、削除後のカーソルと同名の記録で検証する。
- 刻印と起動方式は [reader の共通判定](../../packages/reader-core/src/version/harness.ts)に集約した。設定生成側のディレクトリと CLI の呼称も同じ入力から導けるか検討する。特に Kiro CLI (V2) の配布ディレクトリ `kiro` と現行 CLI 引数 `kiro-v2` の違いを残す。

- [前回からの課題](workflows-2.11.5-update.md) として `STAGE_OUTPUT_AMENDED` と `Review Kept`、競合コピーの監査記録、Validation Basis の表、独自 Unit ステージ、Kiro だけの導入判定を追跡する。`/api/preflight?text=` は上流ですでに廃止された推定関数に依存しているため、公式の代替手段があるかを確認してから API を整理する。これらは今回のリリースに起因する不具合とは区別する。

## 再現手順

`UPSTREAM` は公式 v2.12.0 の独立した checkout、`ANDON` は PR の checkout。上流側では配布物を生成する。比較元のコミットも手元に用意する。PR には同期済みのシェルと文書が入っているため、再度の同期は不要。

```sh
cd "$UPSTREAM"
git rev-parse HEAD
git diff --shortstat 30d674ed196c7051222130ce344bf513c82eff2b HEAD
git diff 30d674ed196c7051222130ce344bf513c82eff2b HEAD -- core/tools
bun install --frozen-lockfile --ignore-scripts
bun scripts/package.ts
bun scripts/package.ts --check

cd "$ANDON"
bun install --frozen-lockfile
bun scripts/check-bundled-shells.ts "$UPSTREAM"
bun run stamp:workflows-pin --check
bun run check:docs-index
bun scripts/check-workflows-drift.ts --upstream "$UPSTREAM"
bun run package:extension
bun run check:workflows-compatibility
bun run check
```

契約と採取物は PR に含まれる。再検査に承認オプションや再登録は不要。
