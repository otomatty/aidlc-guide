import {
  ico,
  esc,
  jump,
  phaseNames,
  phaseEn,
  link,
  image,
  scene,
  quote,
  sources,
  limits,
} from "./guide";
import graph from "../../../../.claude/tools/data/stage-graph.json";
import notes from "./stages.json";
import { workflowVersion } from "./workflows";

// Join only at build time. The website owns the explanations, the workflow owns order and labels.
const stages = graph.map(({ slug, number, name }) => {
  const detail = notes[slug as keyof typeof notes];
  if (!detail) throw new Error("ステージの解説がありません。" + slug);
  return { no: number, title: name, ...detail };
});
export type Page = {
  id: string;
  title: string;
  eyebrow: string;
  lead: string;
  body: string;
  prev?: string;
  next?: string;
  back?: string;
};
const stageLink = (s: (typeof stages)[number]) => "stage-" + s.no.replace(".", "-");
const faq = [
  [
    "start",
    "何から始めるとよいですか？",
    "小さな変更を一つ選びます。チームで対象外の範囲、正しいと判断できる例、確認する人を決めます。",
    "ready",
    "準備を確認する",
  ],
  [
    "permission",
    "AIの利用条件が分からない場合は？",
    "案件の責任者や情報管理の担当者に、利用する製品・契約・入力できる情報を確認します。条件が分かるまで、実データやソースコードは入力しません。",
    "paths",
    "作業範囲を確認する",
  ],
  [
    "brown",
    "既存改修でも最初からやり直す必要がありますか？",
    "既存の設計と現在の動作を出発点にします。変更する関数と影響する画面、変更しない条件を特定し、現在のテスト結果を残してから進めます。",
    "case-change",
    "既存改修の作例",
  ],
  [
    "mob",
    "少人数でもモブワークはできますか？",
    "役割を兼任できる場合は、開発者が画面を共有し、仕様を決められる人と一緒に境界例を確認します。判断できない人だけで結論を決めず、確認事項と期限を記録します。",
    "mob",
    "役割を確認する",
  ],
  [
    "scope",
    "33ステージすべてを実行しますか？",
    "すべての作業で33項目を行うわけではありません。対象の版と作業範囲、提示された計画を確認し、実行するステージと省く理由を読みます。",
    "atlas",
    "ステージ一覧",
  ],
  [
    "setup",
    "導入後にツールを認識しません",
    "新しいターミナルで対象フォルダーを開き、利用中のツールに合わせた設定を確認します。aidlc doctor の結果と、公式ガイドの前提条件を見比べます。",
    "setup",
    "設定と診断",
  ],
  [
    "stuck",
    "承認後に進まないのはなぜですか？",
    "未回答の質問、承認した成果物、前工程で不足している入力を順に確認します。解消しなければ対象フォルダーとバージョンを確認し、再現手順と期待結果を整理します。",
    "resume",
    "中断と再開",
  ],
  [
    "review",
    "AIの承認後もPRレビューは必要ですか？",
    "計画の承認と実際に変更されたコードの検査には、異なる目的があります。プルリクエストの差分、テスト結果、必須レビューの条件を確認し、チームの規則に従います。",
    "review",
    "三つの判断",
  ],
  [
    "resume",
    "担当が替わったらどこから再開しますか？",
    "作業場所と依頼を特定し、直前の承認、実際の差分、未確認のテストを照合します。次の判断が曖昧なら記録の作成者に確認します。",
    "record",
    "引き継ぎの書式",
  ],
  [
    "result",
    "効果はどのように測りますか？",
    "同じチームの規模が近い作業で、手戻り、確認待ち、不具合、作業時間、AI利用料を比較します。計測できない項目は未測定として残します。",
    "retro",
    "振り返りの書式",
  ],
] as const;
export const templates = [
  [
    "plan",
    "試行計画",
    "最初の一件を決める",
    "0",
    [
      ["目的", "注文前に送料が分かるようにする"],
      ["変更箇所と対象外", "送料判定のみ。割引計算と決済は変更しない"],
      ["利用条件", "許可された開発環境で架空の注文データを使う"],
      ["操作する人・判断する人", "開発Aが操作、店舗担当Bが判断"],
      ["受入例", "4,999円は有料。5,000円と5,001円は無料"],
      ["確認日", "初回の金曜日に画面とテスト結果を照合"],
      ["中断条件", "決済処理に影響する場合は中断し、責任者に確認"],
    ],
  ],
  [
    "record",
    "判断・引き継ぎ記録",
    "次の担当者に渡す",
    "2",
    [
      ["対象", "買い物かごの送料判定"],
      ["決めたことと理由", "「以上」に合わせ、5,000円ちょうどを含める"],
      ["検証結果と保存先", "境界3件が合格。チケットにテスト結果を添付"],
      ["未決事項・確認先", "クーポン併用時の表示を店舗担当Bに確認"],
      ["次の作業・担当・期限", "開発Cが翌営業日に表示の回帰テストを行う"],
    ],
  ],
  [
    "retro",
    "振り返り",
    "次の使い方を決める",
    "4",
    [
      ["比較する変更", "同じチームで行った前回の料金条件の変更"],
      ["従来と変わったこと", "実装前に業務担当と境界例を合意できた"],
      ["手戻りと不具合", "仕様の手戻りなし。公開後の不具合は観測中"],
      ["人の作業時間・AI利用料", "作業2時間。AI利用料は未測定"],
      ["次の判断と理由", "継続。転記を減らすため判断の記録先を一つにする"],
      ["次回確認", "次の変更で別の担当者が再開できるかを見る"],
    ],
  ],
] as const;
export function templateText(t: (typeof templates)[number], sample: boolean) {
  return (
    "# " +
    t[1] +
    (sample ? "（記入例）" : "") +
    "\n\n" +
    t[4].map(([k, v]) => "## " + k + "\n\n" + (sample ? v : "未記入")).join("\n\n") +
    "\n"
  );
}
const makeStagePages = (): Page[] =>
  stages.map((s, i) => {
    const phase = Number(s.no[0]);
    return {
      id: stageLink(s),
      title: s.task,
      eyebrow: `ステージ ${s.no}　 /　${s.title}`,
      lead: s.info,
      body: `<div class="split stageview"><div class="visual"><button data-zoom aria-label="イラストを拡大">${image(s.no, s.alt)}<span>${ico("full")} 拡大</span></button></div><div class="group"><b class="flag">PHASE ${phase}　 ${phaseEn[phase]}　 /　${phaseNames[phase]}</b><section class="panel"><h2>人が確かめること</h2><p>${esc(s.check)}</p></section><section class="panel example"><h2>送料を例にすると</h2><p>${s.example}</p></section>${jump("atlas", "ステージ一覧に戻る")}</div></div>`,
      prev: i ? stageLink(stages[i - 1]!) : "atlas",
      next: i === stages.length - 1 ? "atlas" : stageLink(stages[i + 1]!),
      back: "atlas",
    };
  });
export const resources: Page[] = [
  {
    id: "atlas",
    title: "ステージ一覧",
    eyebrow: `aidlc-workflows　/　${workflowVersion}`,
    lead: "フェーズごとに各ステージの目的と判断の例を読めます。実際の作業では、選んだ範囲と計画に応じて必要なステージだけを進めます。",
    body: `<div class="atlas">${phaseNames
      .map(
        (n, i) =>
          `<section><h2><span>PHASE ${i}</span>${n} <small>${phaseEn[i]}</small></h2><div>${stages
            .filter((s) => Number(s.no[0]) === i)
            .map(
              (s) =>
                `<a href="#${stageLink(s)}">${image(s.no, s.alt)}<div><small>STAGE ${s.no}</small><b>${s.task}</b></div></a>`,
            )
            .join("")}</div></section>`,
      )
      .join("")}</div>`,
  },
  ...makeStagePages(),
  {
    id: "faq",
    title: "よくある質問",
    eyebrow: "FAQ　/　困りごとから探す",
    lead: "状況に近い質問を開くと、次に確かめることと関連する解説を読めます。",
    body: `<div class="resource-list">${faq.map(([id, t]) => jump("faq-" + id, ico("chat") + t, "row")).join("")}</div>`,
  },
  ...faq.map(([id, title, a, dest, label]) => ({
    id: "faq-" + id,
    title,
    lead: "",
    eyebrow: "FAQ　/　よくある質問",
    body: `<div class="split simple"><div class="visual">${scene(5)}</div><div class="group"><p class="answer">${a}</p><div class="actions">${jump(dest, label, "primary")}${jump("faq", "質問の一覧")}</div></div></div>`,
    back: "faq",
  })),
  {
    id: "templates",
    title: "テンプレート",
    eyebrow: "チームで使う資料　/　Markdown",
    lead: "必要な書式を開くと、空欄版と記入例の両方をコピー・保存できます。",
    body: `<div class="trio cards">${templates.map(([id, t, p, n]) => jump(id, scene(+n) + `<h2>${t}</h2><p>${p}</p>`, "card")).join("")}</div>`,
  },
  ...templates.map((t) => ({
    id: t[0],
    title: t[1],
    eyebrow: "テンプレート　/　Markdown",
    lead: t[2] + "ための書式です。コピーして、チームで使うチケットや文書に貼り付けてください。",
    body: `<div class="sheetpair">${[false, true].map((v) => `<section>${quote(templateText(t, v), v ? "記入例（架空）" : "空欄版")}<button class="outline" data-download="${t[0]}${v ? "-example" : ""}.md">${ico("down")} Markdownを保存</button></section>`).join("")}</div>`,
    back: "templates",
  })),
  {
    id: "examples",
    title: "二つの開発事例",
    eyebrow: "実践ガイド　/　送料の表示",
    lead: "どちらも架空の開発例です。依頼と判断の理由、テスト結果、次の担当者に渡す記録までをたどれます。",
    body: `<div class="pair cards">${jump("case-new", scene(0) + "<h2>新規開発</h2><p>買い物かごに送料の表示を追加する</p>", "card")}${jump("case-change", scene(3) + "<h2>既存改修</h2><p>5,000円を含むように条件を変更する</p>", "card")}</div>`,
  },
  ...[false, true].map((existing) => ({
    id: existing ? "case-change" : "case-new",
    eyebrow: "実践ガイド　/　架空の作例",
    title: existing ? "既存の送料条件を変更する" : "初めて送料を表示する",
    lead: existing
      ? "5,000円ちょうどの注文だけが対象です。"
      : "最初の完成形を、買い物かごで送料が分かるところまでに絞ります。",
    body: `<div class="case-grid"><div class="group">${quote(existing ? "送料の無料条件を「5,000円超」から「5,000円以上」に修正。影響範囲を調べ、割引と決済を変えずに進める計画を示してください。" : "買い物かごで商品小計が5,000円以上なら送料無料と表示してください。注文の確定は範囲外です。先に受入例を示してください。", "最初の依頼")}<p><b>AIの提案</b>　${existing ? "現在の関数を呼ぶ画面を調べ、変更前のテストを残してから判定を修正する。" : "小計の判定と表示を分け、商品の追加・削除で表示を更新する。"}</p><p><b>判断の理由</b>　${existing ? "既存の割引計算を守るため、送料の比較条件だけを変える。" : "注文前に利用者が送料を把握できれば目的を満たすため、決済の実装を切り離す。"}</p></div><div class="group">${existing ? limits(true) : '<div class="panel"><h2>確認した結果</h2><p>4,999円は有料。商品を追加して5,000円にすると無料。5,001円でも無料。</p></div>'}<p><b>次の担当者へ</b>　${existing ? "境界3件が合格。変更前の結果と差分を開き、クーポン併用時の表示も確認する。" : "金額3件の表示は合格。テスト記録を開き、商品を削除して有料に戻ることも検証する。"}</p>${jump("record", "引き継ぎ記録を開く")}</div></div>`,
    back: "examples",
  })),
  {
    id: "sources",
    title: "参考資料と対象バージョン",
    eyebrow: "出典　/　2026年12月18日確認",
    lead: `AWSの方法論と実践ツールの操作を分けて掲載しています。ステージ図解は ${workflowVersion} が対象です。利用中の版に対応した操作を公式ガイドで確認してください。`,
    body: `<div class="source-list">${sources.map(([name, url, about]) => `<div>${link(url, name)}<span>${about}</span></div>`).join("")}</div><p class="caption">本サイトは独自に構成した学習ガイドです。送料の例とチームの進め方は説明用の一例です。</p>`,
  },
];
