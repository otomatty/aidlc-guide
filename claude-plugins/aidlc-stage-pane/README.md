# AI-DLC ステージパネル

Claude Code のチャット横に、進行中の AI-DLC 案件のステージ進捗を表示する mod（プラグイン）です。記録は読み取るだけで、`aidlc/` には書き込みません。

## 表示内容

パネルには次を出します。

- ヘッダー（案件の説明、案件フォルダ名、Scope、Depth）
- 完了したステージの割合（%）
- フェーズのステッパー（初期化 → 構想 → 方向づけ → 構築 → 運用）
- 「いま」のカード。状態は **承認待ち** / **作業中** / **差し戻し対応中** / **完了**。承認待ちのときは、そのステージで確認することを表示します
- 現在フェーズのステージ一覧
- 記録の相対的な更新時刻（たった今、N分前、N時間前、日付）

## 動作する環境

Claude Desktop の Code タブ、Claude Code on the web、CLI、および VS Code 拡張の Claude Code で動きます。通常の Claude チャットでは mod は実行されません。

## インストール

### ローカル(CLI / Desktop / VS Code)

Claude Code で次を実行します。

```text
/plugin marketplace add otomatty/andon-for-aidlc
/plugin install aidlc-stage-pane@andon-for-aidlc
```

### Claude Code on the web(クラウドセッション)

クラウドセッションでは、claude.ai のアカウントにプラグインを追加します。[claude.ai/customize/plugins](https://claude.ai/customize/plugins) を開き、Add → Add marketplace で `otomatty/andon-for-aidlc` を追加し、`aidlc-stage-pane` をオンにしてから、新しいセッションを開始します。

ローカルで `/plugin install` したプラグインは、そのマシンに留まり、クラウドセッションには引き継がれません。Team / Enterprise プランでは、Owner が追加できるプラグインを制限している場合があります。

公式の手順は [Install and manage plugins](https://code.claude.com/docs/en/plugins/install)（Cloud session タブ）と [Plugins](https://claude.com/docs/plugins/overview) を参照してください。

Claude Desktop と CLI は、アカウントのプラグインを次のセッション開始時に同期プラグインとして受け取ります。起動中のセッションでは `/reload-plugins` で読み込みます。

## 使い方

| コマンド | 動作 |
| -------- | ---- |
| `/aidlc-pane` | パネルを開く |
| `/aidlc-pane <案件フォルダ名>` | その案件に固定して表示する |
| `/aidlc-pane auto` | 固定を解除し、自動選択に戻す |

案件の選び方は、固定がなければ次の順です。

1. `aidlc/spaces/<space>/intents/active-intent` のカーソル
2. 案件が1つだけなら、その案件
3. それ以外は、`aidlc-state.md` がある最新の案件

## 開発

```bash
claude plugin validate claude-plugins/aidlc-stage-pane
claude plugin test claude-plugins/aidlc-stage-pane
bun run build:stage-labels
```

ステージの作業名と確認文は `packages/website/src/content/stages.json` から `bun run build:stage-labels` で生成します。`hooks/stage-labels.ts` は手で編集しません。

## 制限

mod API は新しく、組織のポリシーで mod が無効になっている場合があります。
