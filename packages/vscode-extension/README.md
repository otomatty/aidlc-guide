# AI-DLC Guide

**AI に承認を求められたとき、どのファイルを、何のために読むのか。**

AI-DLC Guide は [AI-DLC Workflows](https://github.com/awslabs/aidlc-workflows) の記録を読み取り、今の工程から確認すべき成果物までを VS Code でつなぎます。画面とガイドは日本語です。

![VS Code で案件の現在地と進捗、各ステージの目的と状態を一覧表示](https://raw.githubusercontent.com/otomatty/andon-for-aidlc/main/docs/images/marketplace/workflow.png)

## 最初の案件を開く

1. 信頼できるプロジェクトのフォルダーを開きます。すでに記録がある場合は `aidlc/` を含むフォルダーを選びます。
2. コマンドパレット（Windows・Linux は `Ctrl+Shift+P`、macOS は `⌘⇧P`）で **`AI-DLC Guide: Open`** を実行します。
3. 「はじめに」または画面左上の **「案件を選ぶ」** から、確認したい案件（インテント）を開きます。次回からはステータスバーからも開けます。

**これから始める場合** は **`AI-DLC Guide: Setup`** で CLI と利用するツールを設定し、対応する AI ツールで `/aidlc 作りたいものの説明` を実行します。拡張機能単体で AI を実行することはできません。

## 承認の前に、工程の目的と出力を確かめる

ステージ一覧で気になる工程を選びます。何を決める工程なのか、入力として何を使ったのか、承認に必要な条件は何かを順に確認できます。

![工程を選んで、ステージの目的と入力・出力、ゲート要求を確認する詳細画面](https://raw.githubusercontent.com/otomatty/andon-for-aidlc/main/docs/images/marketplace/stage.png)

**出力から本文を開いて**、要件の抜けや設計の前提を読み返せます。直したい箇所があれば「エディタで編集」でファイルへ移動し、承認や修正依頼は AI-DLC を実行しているチャットに返します。

![成果物の Markdown を読み、必要に応じてエディターで編集できるプレビュー](https://raw.githubusercontent.com/otomatty/andon-for-aidlc/main/docs/images/marketplace/artifact.png)

## わからない用語を、その場で調べる

工程の詳細で **Open in Docs** を押すと、その工程を解説する節が開きます。標準の全 33 工程に対応しています。右上の **「メニュー」→「ドキュメント」** から、公式ドキュメントの日本語訳・英語原文と利用ガイドを検索できます。進捗や文書を読むために AI サービスへのログインは必要ありません。

![日本語のドキュメント画面でページを検索し、目的別に読みたいガイドを選択](https://raw.githubusercontent.com/otomatty/andon-for-aidlc/main/docs/images/marketplace/docs.png)

_掲載した画面は、この拡張の開発で実際に使った案件の例です。表示項目や時間の推定値は記録によって異なります。_

## 進め方を振り返る

右上の「メニュー」→「効果測定」で、複数の案件の完了時間、承認待ち、差し戻しを比較できます。工程ごとの時間や記録された使用モデルを調べるときは、ステージ詳細の「時間・使用記録」を開きます。

## 利用条件とデータの扱い

- **環境**　デスクトップ版 VS Code 1.100 以降の信頼済みフォルダーで利用します。複数フォルダーを開いた場合は先頭が対象です。仮想ワークスペースには対応していません。
- **対応する記録**　aidlc-workflows の State Version 8・9 を読み取ります。プロジェクトと拡張の対応版が異なるときは、画面の案内と[更新ガイド](https://github.com/otomatty/andon-for-aidlc/blob/main/docs/guides/updating-workflows.md)を確認してください。
- **読み取りと変更**　進捗や成果物はプロジェクトのファイルから読み取ります。セットアップや更新では外部からツールを取得し、設定を書き込みます。以前の拡張が書き込んだ MCP 連携の設定が残っている場合は、起動時に削除することがあります。
- **任意の AI 機能**　「AIに質問する」を使うと、質問・関連文書の抜粋・直近の会話（最大 8 件）が選んだ AI ツールに渡ります。設定の相談では現在の設定内容も渡します。送信先や料金はそのツールの設定・契約に従います。会話と下書きは VS Code のワークスペース内でプロジェクトフォルダーごとに保存します。別のフォルダーの会話や旧版の共有履歴は読み込みません。同じフォルダー内で会話を区切るには「新しい会話」を選びます。機密情報は入力しないでください。

Marketplace から導入した拡張は VS Code の拡張機能画面で更新できます。旧名称 **Andon for AI-DLC** と拡張 ID（`otomatty.andon-for-aidlc`）は共通です。既存の設定と「Open」のショートカットは引き続き使えます。ツールの追加は「Setup」、プラグイン管理は「メニュー」→「設定」にまとめました。

[はじめに](https://github.com/otomatty/andon-for-aidlc/blob/main/docs/guides/getting-started.md) ・ [使い方一覧](https://github.com/otomatty/andon-for-aidlc/tree/main/docs/guides) ・ [不具合の報告](https://github.com/otomatty/andon-for-aidlc/issues) ・ [MIT ライセンス](https://github.com/otomatty/andon-for-aidlc/blob/main/packages/vscode-extension/LICENSE) ・ [第三者の著作物](https://github.com/otomatty/andon-for-aidlc/blob/main/packages/vscode-extension/THIRD_PARTY_NOTICES.md)

AI-DLC Guide はコミュニティが開発する独立した拡張機能です。
