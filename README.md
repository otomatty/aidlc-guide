# AI-DLC Guide

[Web 入門ガイド](packages/website/README.md)では、送料のルールを変更する例を通じて AI-DLC の進め方を 5 章 15 ステップで学べます。

AI-DLC の作業を再開するとき、まず **どこまで進んだか、何を確認すればよいか** を VS Code / Cursor で見られます。ステージを選ぶと、目的・承認前の確認事項・実際の成果物を同じ画面でたどれます。

[はじめに](docs/guides/getting-started.md) · [画面と使い方](packages/vscode-extension/README.md) · [VSIX をダウンロード](https://github.com/otomatty/andon-for-aidlc/releases/latest) · [不具合を報告](https://github.com/otomatty/andon-for-aidlc/issues)

![VS Code で開いた AI-DLC Guide のステージ一覧と現在の進捗](docs/images/marketplace/workflow.png)

**対応 aidlc-workflows バージョン: 2.12.0**（State Version **8** または **9** / **33** ステージ、`docs/official-docs.manifest.json` のピンと同期）。版の更新漏れは `bun run check` で検出します（[互換性チェック](docs/maintenance/release-and-sync.md#互換性チェックdocs-以外の追随)）。

> **旧 Andon for AI-DLC をお使いの方へ**　表示名を「AI-DLC Guide」に戻しました。拡張 ID（`otomatty.andon-for-aidlc`）、`andon.config.json`、MCP サーバー名（`andon`）はそのままです。廃止した3つのコマンドにショートカットを割り当てている場合は、[移行先](#拡張コマンド)を確認してください。別 ID の旧 AIDLC Guide 0.40 系からは、現在の VSIX をインストールし、旧設定ファイルがある場合は `aidlc-guide.config.json` を `andon.config.json` に変更してください。

## 全体像

```mermaid
flowchart LR
  dev(["開発者"])
  ai["AI ツール<br/>Claude Code / Cursor など"]
  rec[("aidlc/ の記録<br/>状態・成果物・監査ログ")]
  guide["AI-DLC Guide<br/>VS Code / Cursor 拡張"]
  dev -- "/aidlc で依頼" --> ai
  ai -- "ステージを実行して<br/>書き込む" --> rec
  rec -- "読み取る" --> guide
  guide -- "現在地・成果物・次の承認" --> dev
```

| 困りごと                         | AI-DLC Guide での確認先                                                              |
| -------------------------------- | ------------------------------------------------------------------------------------ |
| 今どのステージにいるか分からない | [ステージ一覧](#ステージ一覧)                                                        |
| 成果物が多くて全体像が見えない   | 成果物マトリクスと[成果物ビューア](#成果物ビューア)                                  |
| 工程の時間や手戻りを比べたい     | [効果測定](#効果測定)と[時間の算出方法](docs/guides/stage-timing.md)                 |
| 開発中の会話を中断せずに調べたい | [ドキュメント](#ドキュメント)の質問欄と[MCP サーバー](docs/guides/side-questions.md) |

## 画面の構成

```mermaid
flowchart TB
  top["画面上部<br/>Space と案件を選ぶ"] --> menu["右上のメニュー"]
  menu --> home["ステージ一覧"] & eff["効果測定"] & docs["ドキュメント"] & cust["カスタマイズ"] & conf["設定"] & help["はじめに<br/>更新情報"]
  home -- "ステージ" --> detail["ステージ詳細"]
  home -- "マトリクスのセル" --> viewer["成果物ビューア"]
  conf --> setupItems["セットアップ<br/>更新・修復<br/>プラグイン"]
```

## はじめかた

1. デスクトップ版 VS Code 1.100 以降の拡張機能で `@id:otomatty.andon-for-aidlc` を検索し、表示された **AI-DLC Guide** をインストールします。一覧に表示されない場合や VSIX を使う場合は [GitHub Releases](https://github.com/otomatty/andon-for-aidlc/releases/latest) のファイルを **Extensions: Install from VSIX…** からインストールします。
2. 信頼できるプロジェクトを開き、コマンドパレットで **`AI-DLC Guide: Open`** を実行します。記録がある場合は `aidlc/` を含むフォルダーを開いてください。初めてのプロジェクトでは **`AI-DLC Guide: Setup`** で CLI と利用ツールを設定します。
3. 左上で案件を選び、ステージを開きます。まだ案件がなければ、利用する AI ツールのチャットで `/aidlc 作りたいものの説明`（Codex では `$aidlc`）から始めます。

[インストールと初回設定](docs/guides/getting-started.md) ・ [CLI とエンジンの導入・更新](docs/guides/installing-and-updating.md)

## 主な機能

画像はこの拡張の開発に使った案件をデスクトップ版 VS Code で開いたものです。所要時間は作業記録からの推定値です。

### ステージ一覧

左上で Space と案件を選ぶと、現在のステージ、進捗、フェーズごとの完了数とスキップ数が見えます。上部の「現在のステージ」を開くと、次の承認までの推定時間などを確認できます。

### ステージ詳細

![ステージの目的、入力と出力、承認前の確認事項](docs/images/marketplace/stage.png)

「概要」で目的とゲート要求を確認し、「出力」から成果物を開きます。工程の詳しい説明は **Open in Docs**、「時間・使用記録」タブの見方は[ステージ時間の算出方法](docs/guides/stage-timing.md)で調べられます。

### 成果物ビューア

![成果物のプレビューから本文を確認する](docs/images/marketplace/artifact.png)

工程の入力・出力をプレビューでき、「エディタで編集」から元のファイルへ移動できます。複数の Unit を比べるときは、一覧下の成果物マトリクスから該当するセルを開きます。Markdown と Mermaid の図も表示できます。承認・差し戻しは AI-DLC を実行中のチャットで行います。

### ドキュメント

![ドキュメントの検索と最初に読むページ](docs/images/marketplace/docs.png)

[公式文書とガイドを検索](docs/guides/asking-aidlc.md)できます。利用する CLI の準備ができていれば、関連する文書をもとに AI に質問することもできます。質問と関連文書などが AI ツールに渡ります。質問履歴と下書きは拡張のストレージに保存し、ほかのプロジェクトでも表示します。

### 効果測定

[案件ごとの所要時間・承認待ち・差し戻し・品質チェック](docs/guides/effectiveness.md)を、記録が残っている件数と一緒に確認できます。

### カスタマイズ

[チームの開発ルールや工程の構成](docs/guides/customization.md)を編集できます。保存に対応しない環境は閲覧専用です。項目を開くと設定の原文を確認できます。

### プラグイン

「メニュー」→「設定」→「プラグインを管理」で、対応条件と導入状況を確認できます。内蔵の試験版 **focus** は、Jira チケットを起点にテストから実装へ進むワークフローを追加します。導入対象は Claude Code のみをネイティブ版 `aidlc` で設定したプロジェクトです。未完了の作業がある場合は先に完了してください。

### はじめに・更新情報・ヒント

右上のメニューから「はじめに」と「更新情報」を開けます。最初の案内を見直したい場合は、[画面ツアー・ヒントの使い方](docs/guides/onboarding.md)を参照してください。

### Claude Code のパネル(Desktop / Web)

Claude Desktop の Code タブ、Claude Code on the web、CLI では、チャット横のパネルに進行中の案件のステージ進捗を出せます。インストールと使い方は [AI-DLC ステージパネル](claude-plugins/aidlc-stage-pane/README.md) を参照してください。通常の Claude チャットではこのパネルは動きません。

## バージョンの確認と更新

```mermaid
flowchart TD
  open["プロジェクトを開く"] --> q{"ツール・固定バージョン・<br/>この PC のエンジンが<br/>対応版と一致する？"}
  q -- "一致" --> ok["Dashboard を表示"]
  q -- "プロジェクトが古い" --> old["プロジェクトの更新を案内"]
  q -- "プロジェクトが新しい" --> new["AI-DLC Guide の更新を案内<br/>対応する AI-DLC Guide がなければ<br/>対応版に戻すコマンドを示す"]
  q -- "この PC の<br/>エンジンだけ新しい" --> pin{"プロジェクトは<br/>バージョンを固定済み？"}
  pin -- "固定済み" --> ok
  pin -- "未固定" --> fix["対応版に固定するか<br/>PC の既定を戻す"]
```

対応版と一致しない間は、同梱ドキュメントの閲覧・更新・Doctor だけを使えます。対応版は `WORKFLOWS_TARGET_VERSION` で指定し、上流の最新版へ自動では追従しません。プレビュー版は対応外として案内します（[バージョン確認の設計](docs/maintenance/version-gate-design.md)）。

```mermaid
flowchart LR
  conf["右上のメニュー → 設定"] --> upd["更新・修復"]
  upd --> cli["このマシンの CLI<br/>共有ファイルは変えない"]
  upd --> eng["プロジェクトのエンジン<br/>全ツールと固定版を揃える"]
  ide["VS Code の拡張機能画面"] --> ext["AI-DLC Guide の更新"]
  eng -. "設定の競合" .-> repair["AI で修正して更新"]
```

固定バージョンの扱い、失敗時の復元、同時に設定できないツールなどは[CLI とエンジンを導入・更新する](docs/guides/installing-and-updating.md)にまとめています。設定の競合は[更新時の問題を診断・修正する](docs/guides/updating-workflows.md)を参照してください。

## アーキテクチャ

```mermaid
flowchart TB
  ext["VS Code / Cursor 拡張<br/>vscode-extension"]
  web["開発用サーバー<br/>dashboard-server<br/>Bun・127.0.0.1"]
  mcp["チャット用 MCP<br/>mcp-server<br/>Bun・stdio"]
  ui["Dashboard UI<br/>dashboard"]
  api["api-core<br/>読取・カスタマイズ API"]
  core["読取の部品<br/>reader-core・docs-bridge<br/>official-docs"]
  ext -- "Webview" --> ui
  web -- "配信" --> ui
  ui -- "postMessage / HTTP" --> api
  api --> core
  mcp --> core
```

依存の向きと置き場の規約は[packages/README.md](packages/README.md)を参照してください。

## リファレンス

### 拡張コマンド

| コマンド                         | 用途                                                  |
| -------------------------------- | ----------------------------------------------------- |
| `AI-DLC Guide: Open`             | IDE 内 Dashboard（セットアップ完了前はセットアップ）  |
| `AI-DLC Guide: Setup`            | CLI の準備・環境構築・ツールの追加・診断              |
| `AI-DLC Guide: Update Workflows` | このマシンの CLI とプロジェクトのエンジンの更新・修復 |
| `AI-DLC Guide: Show Welcome`     | 「はじめに」                                          |
| `AI-DLC Guide: Show What's New`  | 「更新情報」                                          |
| `AI-DLC Guide: Register MCP`     | Claude Code / Cursor の MCP と文書参照 Skill を登録   |

[操作の見直し](docs/reviews/marketplace-ux-review.md)で次の3コマンドを廃止しました。独自のキーボードショートカットを設定している場合は、割り当てを変更してください。

| 旧コマンド ID            | 現在の操作                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `andon.installWorkflows` | `AI-DLC Guide: Setup`（`andon.setup`）→「ツールを追加」                                                       |
| `andon.openPlugins`      | 「メニュー」→「設定」→「プラグインを管理」                                                                    |
| `andon.checkUpdate`      | VS Code の拡張機能画面で AI-DLC Guide を開く。VSIX での導入は[導入手順](docs/guides/getting-started.md)を参照 |

### パッケージ

| パッケージ（`packages/`） | 役割                                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `vscode-extension`        | VS Code / Cursor 拡張（第一サーフェス）                                                                             |
| `website`                 | 開発チーム向けの静的な入門サイト。拡張とは独立してビルド・配信する                                                  |
| `dashboard`               | React UI（拡張の Webview で表示）                                                                                   |
| `api-core`                | 読取・カスタマイズ API（HTTP / postMessage 共通）                                                                   |
| `dashboard-server`        | 開発用のローカルサーバー（Bun、`127.0.0.1`）。AI による画面確認とスクリーンショット撮影に使い、利用者には提供しない |
| `mcp-server`              | Claude Code / Cursor 向けの読取専用 MCP                                                                             |
| `reader-core`             | `aidlc-state.md`・成果物・監査の読取                                                                                |
| `docs-bridge`             | ステージ slug・用語・エージェント → 公式 docs                                                                       |
| `official-docs`           | 同梱した公式ドキュメントの読込・検索                                                                                |
| `shared-types`            | 全サーフェス共通の型と定数                                                                                          |
| `core-utils`              | パスの封じ込めなど、読取境界の共通処理                                                                              |

### 設定ファイル

ワークスペースルートの[`andon.config.json`](andon.config.json)で docs の読み取り元とプロジェクトリンクを設定します。

| キー           | 用途                                                                         |
| -------------- | ---------------------------------------------------------------------------- |
| `docsRepoPath` | 公式 docs のルート（excerpt 読取）。相対パスは config ファイル基準           |
| `projectLinks` | 右上のメニューの「プロジェクトリンク」に出す追加リンク `{ label, target }[]` |

ステージ詳細の「Open in Docs」は、常に同梱の公式ドキュメントを開きます（開き先を差し替える `stageDocs` / `docsBaseUrl` は廃止）。

### 前提

| 項目                  | 条件                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------- |
| エディター            | VS Code 1.100 以上（拡張ホストの Node 20 が前提）。Cursor などのフォークも同じ下限                |
| 対象ワークスペース    | [冒頭の対応版](#ai-dlc-guide)を参照。ほかの版は[更新を案内](#バージョンの確認と更新)              |
| [Bun](https://bun.sh) | MCP やカスタマイズの保存などで使用                                                                |
| AI ツール             | MCP は Claude Code か Cursor。ドキュメントへの質問は Claude Code / Cursor / GitHub Copilot の CLI |

## 開発

```bash
bun install --frozen-lockfile
bun run dev:website         # 入門サイトをビルドして http://127.0.0.1:3000 で起動
bun run build:website       # 入門サイトを packages/website/dist/ に生成
bun run build:extension     # 拡張ホストでのデバッグ起動用
bun run package:extension   # packages/vscode-extension/*.vsix を作成
bun run test        # Vitest（素の `bun test` は dashboard を拾わない）
bun run lint        # oxlint（@shadcn/lint 含む）+ canonical クラス・パス + actionlint・CI 方針
bun run lint:fix    # oxlint の安全な自動修正
bun run format      # oxfmt の整形
bun run check       # 品質チェック全体
```

`bun run check` は、Lint・整形・型・文書索引・プラグイン・互換性・テスト（カバレッジ付き）・監査ログ・依存の脆弱性を順に検査します。依存更新と main 保護は[依存更新と品質チェック](docs/maintenance/dependency-quality.md)を参照してください。

Claude Code で開発するときは、`AGENTS.md` を読み込む設定を各自で一度有効にします（[手順](AGENTS.md#claude-code-load-this-file)）。

## リリースと同期

```mermaid
flowchart LR
  merge["main にマージ"] --> label{"リリースラベル"}
  label -- "なし・release:patch" --> bump["バージョンを上げる"]
  label -- "release:minor・release:major<br/>（更新情報の追加が必須）" --> bump
  label -- "release:skip" --> skip["リリースしない"]
  bump --> rel["VSIX を GitHub Releases に添付"]
  daily["毎日 03:00 UTC<br/>公式の最新安定版を確認"] -- "差分あり" --> draft["Draft の同期 PR"]
```

GitHub Releases と Marketplace への公開は別の操作です。[リリースと upstream 同期](docs/maintenance/release-and-sync.md)と [Marketplace 公開手順](docs/maintenance/marketplace.md)を参照してください。

## 設計上の約束

| 約束                           | 内容                                                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| 読取が基本                     | 進捗や成果物の表示は読み取りのみ。設定変更などの書き込み先は下表を参照                                       |
| aidlc-workflows 本体は触らない | 導入・更新・プラグインの反映は公式のインストーラーと CLI に任せる                                            |
| 独自のクラウドを持たない       | 開発用サーバーも `127.0.0.1` だけで待ち受ける。外部への主な接続は GitHub Releases と、選んだ AI ツールの CLI |

| 書き込む操作               | 書き込む先                                                     |
| -------------------------- | -------------------------------------------------------------- |
| `[Answer]:` への回答       | `*-questions.md`                                               |
| セットアップ・更新         | 公式インストーラーと `aidlc config`（`.aidlc-version` を含む） |
| カスタマイズの保存         | ルール・資料・プラグインの定義                                 |
| プラグインの導入・無効化   | `aidlc` CLI 経由                                               |
| Space の切り替え           | 作業中の Space の記録                                          |
| MCP・文書参照 Skill の登録 | `.mcp.json` など。起動時には登録済みの管理対象も更新           |

## ドキュメント

| 文書                                                                         | 内容                                                                    |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [docs/guides/README.md](docs/guides/README.md)                               | **使い方ガイド一覧**（ユースケース別）                                  |
| [docs/prd/PRD.md](docs/prd/PRD.md)                                           | 要件・マイルストーン                                                    |
| [AGENTS.md](AGENTS.md)                                                       | Cursor / Claude Code での AI-DLC の進め方と、このリポジトリの開発ルール |
| [packages/README.md](packages/README.md)                                     | パッケージの依存の向きと置き場の規約                                    |
| [docs/maintenance/release-and-sync.md](docs/maintenance/release-and-sync.md) | リリース / upstream 同期の詳細（メンテナ向け）                          |

## ライセンス

拡張機能は [MIT ライセンス](packages/vscode-extension/LICENSE) で提供します。公式ドキュメントの原典、同梱ライブラリなどの利用条件は [第三者の著作物](packages/vscode-extension/THIRD_PARTY_NOTICES.md) を参照してください。AI-DLC Guide は [awslabs/aidlc-workflows](https://github.com/awslabs/aidlc-workflows) を利用する独立したプロジェクトです。
