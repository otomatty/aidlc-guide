# MCP で進捗と成果物を調べる

> 作業中のチャットとは別のセッションから進捗を確認したい方へ
>
> 関連: [はじめに](./getting-started.md) · パッケージ詳細は [packages/mcp-server/README.md](../../packages/mcp-server/README.md)

## このガイドでできるようになること

「今のステージは何をする段階？」「この成果物の中身は？」といった質問を、**読取専用**の MCP で済ませる。

MCP はワークフロー状態を進めたり、インテントを切り替えたりしません。

## 準備（MCP）

1. `bun --version` で Bun を起動できることを確認します。
2. 信頼できるプロジェクトでコマンドパレットを開き、**`AI-DLC Guide: Register MCP`** を実行します。
3. Claude Code / Cursor の AI セッションを再起動します。Claude Code では `/mcp` に `andon` が表示されることを確認します。

登録時にプロジェクトの MCP 設定と文書参照用の Skill を更新します。配布版では拡張に同梱した `dist/aidlc-mcp.mjs` を起動します。手動で設定する場合や開発中のソースから起動する場合は [MCP の README](https://github.com/otomatty/andon-for-aidlc/tree/main/packages/mcp-server) を参照してください。

## MCP ツール（何を聞くか）

| ツール                | 質問の例                             |
| --------------------- | ------------------------------------ |
| `aidlc_status`        | 今どのフェーズ / ステージ / ゲートか |
| `aidlc_next_steps`    | 次のステージと、人間に求められること |
| `aidlc_read_artifact` | レコード相対パスの成果物本文         |

応答は日本語テキスト + 構造化 JSON です。ステージの解説や「Bolt」「Gate」などの用語は、文書ツール（`aidlc_docs_search` / `aidlc_docs_read`）で同梱ドキュメントから引きます（[文書への質問ガイド](asking-aidlc.md)）。

## うまくいかないとき

| 症状                                   | 確認すること                                                           |
| -------------------------------------- | ---------------------------------------------------------------------- |
| `/mcp` に出ない                        | `.mcp.json` のマージと Claude Code 再起動                              |
| 「アクティブなインテントがありません」 | 正常な劣化応答。Intent を作る / 有効化する                             |
| State Version が合わない               | 対応は **7** のみ。本体の workflows 版を確認                           |
| 成果物が読めない                       | パスがアクティブインテントの記録ディレクトリ内か（`../` は拒否される） |

## 次に読む

- 画面で成果物を追う → [Dashboard で現在地と成果物を読む](./reading-workflow.md)
