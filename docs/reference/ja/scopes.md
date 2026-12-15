# スコープ

## Classic scope

新規の Classic は全 33 ステージのうち、Build and Test までの 18 ステージを選びます。Ideation、CI Pipeline、Operation は含みません。既存の作業では記録済みのグラフを維持します。従来の 26 ステージで進める場合は `workshop` を使います。

- 深度とテストは Standard です。レビューは advisory ですが、Swarm が実装する Unit のレビューには各ステージの区分を適用します。
- Sensors、Learnings、Plan Approval は有効です。Skeleton、Summary Confirmation、Collaborators、Guard Policy は無効です。
- Inception では各ステージで 1 回承認します。Construction を Unit ごとに進める場合は、各 Unit のコード計画を承認します。「Review each checkpoint」を選んだ場合はチェックポイントごとに承認します。チームで担当する Unit は自分たちのゲートを使います。

## Feature scope

Feature は Initialization から Operation までの全 33 ステージを含みます。深度は Standard です。

[スコープと深度](../guide/05-scopes-and-depth.md)で各スコープを比較できます。[Interactive Composer](../guide/05-1-interactive-composer.md)では、選択内容に合った開始コマンドを作成できます。
