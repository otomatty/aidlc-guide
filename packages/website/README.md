# AI-DLC Guide 入門サイト

送料の条件を「5,000 円を超える」から「5,000 円以上」に変える例を通して、AI と人が要件を決め、変更を検証し、公開後に振り返るまでを学びます。5 章 15 ステップの本文から、ステージごとの図解、FAQ、Markdown テンプレートに移動できます。

## 手元で読む

リポジトリのルートで実行します。Bun のバージョンはルートの [package.json](../../package.json) に合わせます。

```sh
bun install --frozen-lockfile
bun run dev:website
```

[http://127.0.0.1:3000](http://127.0.0.1:3000) を開きます。教材を編集したら、別のターミナルで `bun run build:website` を実行してブラウザを更新してください。起動時に `PORT` と `HOST` を指定できます。

## 作業別のコマンド

| 目的                     | ルートで実行するコマンド        | 結果                                                         |
| ------------------------ | ------------------------------- | ------------------------------------------------------------ |
| 配信用にビルド           | `bun run build:website`         | `packages/website/dist/` に HTML、CSS、JS、画像を生成        |
| ビルド済みのサイトを確認 | `bun run start:website`         | Hono が `dist/` のみを配信                                   |
| オフラインで配布         | `bun run standalone:website`    | `packages/website/offline.html` に画像・CSS・JS を埋め込む   |
| サイトをテスト           | `bun run test packages/website` | Vitest でビルド、検索、本文のリンク、Hono の HTTP 応答を検証 |
| リポジトリ全体を検証     | `bun run check`                 | 拡張とサイトをまとめて検証                                   |

静的ホストを使う場合は `dist/` の中身だけを配置します。ページ移動は URL のハッシュを使います。ブラウザでは JavaScript を有効にしてください。端末には最後に開いた本文ステップの ID だけを保存します。検索語やチェック項目は外部に送信しません。

## Cloudflare Workers での公開

[自動デプロイ](../../.github/workflows/deploy-website.yml)は、`main` への push に `packages/website/**` の変更が含まれると実行されます。PR をマージしたときも同じです。拡張だけの変更や PR の作成では公開されません。ステージ定義などサイト外の変更だけを反映する場合は、GitHub の Actions で **Deploy website to Cloudflare Workers** を選び、**Run workflow** から `main` を指定します。

[Wrangler の設定](wrangler.json)で指定した Worker 名は `ai-dlc-guide` です。公開するのは `dist/` の静的ファイルだけです。ローカルの Hono と同じレスポンスヘッダーをビルド時に `dist/_headers` に書き出します。

### 初回設定

1. Cloudflare で公開先アカウントの `workers.dev` サブドメインを確認します。同じ名前の Worker がある場合は、このサイトの更新先であることを確認してください。
2. GitHub リポジトリの **Settings → Secrets and variables → Actions** に、次の値を登録します。

| キー                    | 種別                   | 値                                                                    |
| ----------------------- | ---------------------- | --------------------------------------------------------------------- |
| `CLOUDFLARE_ACCOUNT_ID` | Secret または Variable | 公開先の Cloudflare アカウント ID                                     |
| `CLOUDFLARE_API_TOKEN`  | Secret                 | 対象アカウントに限定し、Workers Scripts の編集を許可した API トークン |

トークンは公開ステップだけに渡します。ソースやログに記録しないでください。設定方法は [Cloudflare の GitHub Actions ガイド](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)を参照してください。

### 確認と再実行

- 手元ではルートで `bun run build:website` を実行し、`packages/website/` に移動して `bun x --no-install wrangler deploy --dry-run` で構成を確認します。`bun x --no-install wrangler dev --local` で配信を試せます。
- 公開後は `workers.dev` のトップページと生成した HTML が一致することを確認し、Actions の実行概要に URL を表示します。
- 認証情報の不足で失敗した場合は、登録後に `main` から手動実行できます。不具合のある変更は該当の PR を revert し、その差分を `main` にマージすると再公開されます。

## 教材とコードの置き場

| 変更したいもの                                   | ファイル                                                                                                        |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| 章構成、入門手順、作例の図表                     | [src/content/guide.ts](src/content/guide.ts)                                                                    |
| ステージごとの解説、確認事項、事例、代替テキスト | [src/content/stages.json](src/content/stages.json)                                                              |
| ステージ一覧、FAQ、テンプレート                  | [src/content/resources.ts](src/content/resources.ts)                                                            |
| 導入前の確認項目                                 | [src/content/readiness.ts](src/content/readiness.ts)                                                            |
| 画面構成、見た目、イラスト                       | [src/document.ts](src/document.ts)、[src/style.css](src/style.css)、[public/img/](public/img/)                  |
| 現在地と検索                                     | [src/client.ts](src/client.ts) の TanStack Store、[src/lookup.ts](src/lookup.ts) の TanStack Match Sorter Utils |
| 静的生成と配信                                   | [scripts/build.ts](scripts/build.ts)、[src/server.ts](src/server.ts)                                            |
| 要件と検証項目                                   | [docs/requirements.md](docs/requirements.md)、[tests/site.test.ts](tests/site.test.ts)                          |

ステージの順序・番号・英語名は拡張と共通の [ステージ定義](../../.claude/tools/data/stage-graph.json) から取得し、`slug` で解説を対応付けます。公式資料へのリンクは[同梱文書の対象版](../../docs/official-docs.manifest.json)に合わせます。版を更新した際は、ステージ番号に対応する画像・作例が正しいかも確認してください。

配信時に VS Code、ダッシュボード用の開発サーバー、AI サービスへの接続は不要です。Web サイトだけの変更には PR で `release:skip` を付けます。拡張のバージョンと VSIX は変更しません。
