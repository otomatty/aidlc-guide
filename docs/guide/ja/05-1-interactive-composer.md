# Interactive Composer

新しい作業を始めるための `/aidlc` コマンドを作成します。スコープを選び、必要な設定と実行するステージを調整し、作成したコマンドをエージェントのチャットに貼り付けます。コマンドに含まれるのは変更したオプションだけです。ほかの項目はスコープの既定値を使います。コマンドを作成する段階ではプロジェクトに変更はありません。

[公式サイトで Interactive Composer を開く](https://awslabs.github.io/aidlc-workflows/guide/05-1-interactive-composer/)

対話画面には JavaScript が必要です。オフラインの場合や JavaScript を使えない場合は、[スコープごとのステージ一覧](05-scopes-and-depth.md#stage-by-scope-matrix)で各スコープの対象を、[CLI コマンド](12-cli-commands.md)で利用できるオプションを確認してください。

## `/aidlc compose` との使い分け

Interactive Composer は自分で選んだ項目からコマンドを作成します。[Adaptive Composer](05-scopes-and-depth.md#the-adaptive-composer)（`/aidlc compose`）はエージェントです。依頼内容とコードを読み、作業に必要な最小限のステージ構成を提案し、承認を求めます。

公式サイトのスコープ、ステージ、オプションのデータは、ドキュメントの公開時に AI-DLC のソースから生成されます。サイトの公開版と手元の固定版が異なる場合は、利用できる設定を手元の版でも確認してください。

## 次に読む

- [スコープ・深度・テスト戦略](05-scopes-and-depth.md)で、各スコープの用途を確認できます。
- [フェーズとステージ](04-phases-and-stages.md)で、ステージごとの作業を確認できます。
- [CLI コマンド](12-cli-commands.md)で、開始コマンドに使えるオプションを確認できます。
