# AI-DLC Guide の紹介資料

社内のConfluenceやチーム向け案内に使う本文と、拡張のオンボーディング用文案です。

| ファイル                                                     | 用途                                                                    |
| ------------------------------------------------------------ | ----------------------------------------------------------------------- |
| [andon-introduction.md](./andon-introduction.md) | 社内向けの紹介本文。実画面7枚、機能説明、導入手順、最初に試す操作を掲載 |
| [onboarding-content.md](./onboarding-content.md)             | 「はじめに」ページの文案・画像の使い方・表示条件。拡張に実装済み        |
| [images/](./images/)                                         | 本文とオンボーディングで共用する実画面のWebP                            |

## Confluenceへの掲載

1. `andon-introduction.md` を掲載用の本文として使います。Markdownを取り込める社内ツールがある場合は、その方法で取り込みます。通常のエディターを使う場合は、Markdownのプレビューから本文をコピーし、見出し・表・箇条書きの整形を確認してください。
2. `images/` の7枚を掲載先ページに添付し、本文の図1〜図7の位置に挿入します。ローカルの相対パス `./images/...` は、本文を貼り付けるだけではConfluenceの添付画像にはなりません。画像は拡張に同梱するため、軽いWebPにしています。掲載先でWebPを表示できない場合は、PNGに変換して添付してください。
3. 図の説明文を画像の直下に残し、拡大して文字を読めることを確認します。代替テキストにはMarkdownの画像説明を使えます。
4. 社内のVSIX配布先や問い合わせ先が決まっていれば、導入手順の直前または末尾に追記します。
5. 掲載日を実際に公開する日付に合わせ、本文のリンクと画像をプレビューで確認します。

Confluence Cloudでは画像をページへドラッグ＆ドロップするか、画像・ファイルの挿入から追加できます。詳細は[Atlassianの画像挿入ガイド](https://support.atlassian.com/confluence-cloud/docs/display-files-and-images/)を参照してください。Data Centerや社内拡張を利用する環境では、その環境の挿入方法を使ってください。

この資料の作成時点では、Confluenceへの投稿や添付ファイルのアップロードは行っていません。

## 短い紹介文

> AI-DLC Guide は、AI-DLCの現在地・成果物・進め方をVS Code / Cursor内で確認できる拡張機能です。工程ごとの確認事項を読み、AIが作った文書を開き、内蔵ドキュメントで手順を調べられます。チーム向けの設定や、案件ごとの実行記録の振り返りにも利用できます。まずは一つの案件で、現在地と成果物を確認してみてください。

## 撮影記録

2026年12月16日、Linux のデスクトップ版 VS Code 1.151.0 にローカルでビルドした VSIX をインストールし、拡張の画面をウィンドウごと撮影しました。表示領域は 1536 × 960 ピクセルです。図1・3 は Dark Modern（`window.zoomLevel` は 0.7）、ほかは Light Modern（同 1）です。

- このリポジトリの AI-DLC 記録と設定を専用の作業フォルダーに複製し、既存の `260720-aidlc-guide-prd` と同じスペースの実行記録を表示しました。CLI は 2.12.0 です。
- テスト用の VS Code プロファイルを使用しました。画像の合成や文字の差し替えはありません。質問の送信、ワークフローの承認、プラグインの導入は行っていません。
- 効果測定の数値は例です。記録の有無に応じて指標ごとに集計対象が変わります。導入による改善幅を示すものではありません。

| 図 | 紹介資料・オンボーディングの画像 | Marketplace の PNG | 撮影した操作・状態 |
| --- | --- | --- | --- |
| 1 | `01-workflow.webp` | [workflow.png](../images/marketplace/workflow.png) | 完了した案件で Ideation を展開 |
| 2 | `02-stage-guide.webp` | [stage.png](../images/marketplace/stage.png) | `intent-capture` の目的・出力・ゲート要求を表示 |
| 3 | `02b-artifact.webp` | [artifact.png](../images/marketplace/artifact.png) | 出力から `intent-capture-questions.md` を開き、最初の質問と回答を表示 |
| 4 | `03-documents.webp` | [docs.png](../images/marketplace/docs.png) | 「メニュー」→「ドキュメント」のトップページ |
| 5 | `04-customization.webp` | — | カスタマイズで「閲覧のみ」とスコープを表示 |
| 6 | `05-effectiveness.webp` | — | 効果測定で 6 案件のうち、指標ごとに記録の残る件数を表示 |
| 7 | `06-setup.webp` | — | `AI-DLC Guide: Setup` で CLI・プロジェクトともに準備済みの状態 |
| はじめにのみ | `07-plugins.webp` | — | 「設定」→「プラグインを管理」→「focus」。複数ツールのため導入できない状態と、変わるステージを表示 |

## 画像を更新するとき

1. 公開可能な案件で、機密情報や個人のパス、無関係なプロジェクト、チャット本文が写っていないことを確認します。
2. 表の最初の4枚は `docs/images/marketplace/` に PNG で保存します。全8枚を同じ解像度の可逆圧縮 WebP に変換し、`docs/introducing/images/` の同名ファイルを更新します。セットアップ以外の7枚を拡張内でも使います。
3. この記録と紹介本文、`packages/dashboard/src/features/onboarding/content/welcome.ts` の `CAPTURED_ON`、各画像の説明・代替テキストを確認します。解像度を変えたときは `SHOT_WIDTH` と `SHOT_HEIGHT` も合わせてください。
4. [Marketplace 公開前の確認](../maintenance/marketplace.md)に従い、ビルドした VSIX の「はじめに」と GitHub 上の画像を確認します。
