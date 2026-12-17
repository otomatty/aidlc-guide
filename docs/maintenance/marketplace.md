# AI-DLC Guide を Visual Studio Marketplace に公開する

GitHub Releases の自動リリースと Marketplace への掲載は別々に管理します。現在の [release.yml](../../.github/workflows/release.yml) がアップロードする先は GitHub Releases です。Marketplace の公開操作はリリース担当者が行います。

## 1. 掲載内容と発行元を確認する

- [マニフェスト](../../packages/vscode-extension/package.json) の表示名は **AI-DLC Guide** です。既存の拡張 ID は `otomatty.andon-for-aidlc` です。表示名の変更に伴う `publisher` や `name` の変更は不要です。別 ID で公開すると、既存ユーザーの設定・更新経路が分かれます。
- [Marketplace の発行元管理画面](https://marketplace.visualstudio.com/manage)で `otomatty` を管理できることと、対象の拡張・バージョンに対する公開権限を確認します。GitHub のリポジトリ所有権とは別に確認が必要です。初回は発行元 ID と表示名の利用可否も確認します。
- 公開済みの版は `packages/vscode-extension/` から `bunx vsce show otomatty.andon-for-aidlc --json` でも照会できます。アクセス拒否やネットワークエラーから空き状況は判断できません。別の作者の所有物と判明した場合は操作を止め、配布 ID と移行手順を再検討します。
- Marketplace の本文は[拡張直下の README](../../packages/vscode-extension/README.md) です。リポジトリ直下の README は開発情報を含みます。[更新履歴](../../packages/vscode-extension/CHANGELOG.md)と[拡張内の更新情報](../../packages/shared-types/src/whats-new.ts)も確認します。
- [MIT ライセンス](../../packages/vscode-extension/LICENSE)と[第三者の著作物](../../packages/vscode-extension/THIRD_PARTY_NOTICES.md)を確認します。依存先や上流版を変えたときは、ビルド時に収集するライセンス本文と、別記しているライブラリ・原典の条件も照合します。
- アイコンは [SVG 原稿](../images/brand/icon.svg)から作った [256 × 256 の PNG](../../packages/vscode-extension/media/icon.png) です。PNG の周囲の透明部分を保ち、明暗両テーマと小さなタブ表示で確認します。[撮影記録](../introducing/README.md)と[削除・統合した機能と移行先](../reviews/marketplace-ux-review.md)も参照してください。

## 2. ローカルで配布物を検査する

リポジトリのルートで、CI と同じ版の Bun と、同梱の `@vscode/vsce` を実行できる Node.js を使います。

```bash
bun install --frozen-lockfile
AIDLC_ACTIVE_INTENT=260730-docs-i18n bun run check
bun run package:extension
```

`AIDLC_ACTIVE_INTENT` は、このリポジトリのテストが参照する CI と同じ記録です。ドキュメントを更新した場合は検査の前に `bun run build:docs-index` を実行します。

- [ ] `packages/vscode-extension/andon-for-aidlc-<version>.vsix` を ZIP として検査します。マニフェスト、アイコン、README、CHANGELOG、MIT 本文、第三者の表示、`dist/THIRD_PARTY_NOTICES.txt`、`media/dashboard/THIRD_PARTY_NOTICES.md` が含まれることを確認します。
- [ ] `dist/extension.js`、`dist/aidlc-docs.mjs`、`dist/aidlc-mcp.mjs`、プラグイン本体と隠しメタデータ、Webview と同梱文書が揃い、`.env`、作業記録、テスト用ファイル、ソースマップが混ざっていないことを確認します。ホストは esbuild でバンドル済みです。Vite の分割ファイルと同梱文書のため `vsce` のファイル数警告が出る場合があります。
- [ ] VS Code 1.100 系と現行版を別プロファイルで起動し、**Extensions: Install from VSIX…** で導入します。未設定の空フォルダーで `AI-DLC Guide: Open` からセットアップを開き、意図しないインストールや書き込みがないか確認します。
- [ ] 設定済みのフォルダーで、初回案内 → 案件選択 → 工程 → 成果物 → 元の工程へ戻る → Open in Docs を試します。同じフォルダーで Open を繰り返してもタブが増えないこと、ライト・ダーク両テーマと分割表示で読めることを確認します。任意の AI 機能は送信先と履歴の案内まで確認できます。
- [ ] コマンドパレットで `AI-DLC Guide:` に一致する操作が6件であること、ツールを「セットアップ」から追加できること、プラグインの管理画面を「設定」から開いて戻れることを確認します。
- [ ] 異なるフォルダーで質問の下書きが混ざらず、同じフォルダーに戻ると復元されることを確認します。確認に AI への送信は不要です。
- [ ] 対応エンジンがない場合のカスタマイズで、設定の閲覧・JSON 書き出しはでき、変更や取り込みはできないことを確認します。対応する環境では保存・エラー表示も確認します。

## 3. リリース版を選び、画像を確認する

[リリース手順](release-and-sync.md)に従い、PR では `version` を手動で変更しません。今回は公開コマンドを3件廃止し、既存のキー割り当てを変更する必要があるため、`release:major` を推奨します。マージ後、対象タグの GitHub Release に添付された VSIX の版・ID・内容と、その版が Marketplace に未登録であることを確認します。公開にはこのリリース版を使います。

掲載画像の参照先は公開リポジトリの `main` です。ブランチ上での確認にはローカルの [4枚の PNG](../images/marketplace/) を使い、マージ後にリリース版と同じコミットの作業ツリーで次の照合を行います。

```bash
set -eu
for file in workflow stage artifact docs; do
  path="docs/images/marketplace/$file.png"
  curl --fail --silent --show-error --location \
    "https://raw.githubusercontent.com/otomatty/andon-for-aidlc/main/$path" | cmp "$path" -
done
```

画像と本文中のガイド・ライセンス・不具合報告のリンクを、サインインしていない状態でも開けることを確認します。公開前の URL 未反映やキャッシュの古い画像は、この段階で解消してください。

## 4. 公開の承認後に行う操作

1. [発行元管理画面](https://marketplace.visualstudio.com/manage)で、初回は Visual Studio Code の新規拡張を作成し、既存の場合は対象拡張の新バージョンを選んで、確認した VSIX をアップロードします。CLI を使う場合は、同じ VSIX を `bunx vsce publish --packagePath <リリース版のVSIX>` に指定します。どちらか一方だけを実行します。
2. 認証情報をリポジトリやシェル履歴に書き込まず、[Microsoft の公開手順](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)に従います。公開先の確認やビルドに `publish` は使いません。
3. 検証完了後、[掲載ページ](https://marketplace.visualstudio.com/items?itemName=otomatty.andon-for-aidlc)の名称・発行元・版・アイコン・画像4枚・更新履歴を確認します。新規プロファイルで `@id:otomatty.andon-for-aidlc` を検索し、インストール後に Open を試します。
4. 既存の VSIX 利用者には配布経路を案内します。Marketplace 版は VS Code の拡張機能画面、GitHub 版は Releases から対象の VSIX を入手し、エディターの「VSIX からのインストール」で入れ替えます。プロジェクトの AI-DLC を更新する操作は `Update Workflows` です。
