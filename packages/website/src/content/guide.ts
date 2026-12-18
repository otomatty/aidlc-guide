import { workflowVersion, officialGuide as docs } from "./workflows";
import { readiness } from "./readiness";
export const chapters = [
  ["基本を知る", "人とAIの役割", "basics", "book"],
  ["導入の準備", "対象と環境", "ready", "check-square"],
  ["要件を決める", "依頼と合意", "intent", "chat"],
  ["開発を進める", "設計と検証", "unit", "console"],
  ["運用と改善", "公開と次の一件", "release", "report"],
] as const;

export const esc = (t: string) =>
  t
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const pad = (x: number) => String(x).padStart(2, "0");
export const ico = (id: string) =>
  `<svg class="ic" aria-hidden="true"><use href="#i-${id}"/></svg>`;
export const jump = (hash: string, title: string, style = "textlink") =>
  `<a class="${style}" href="#${hash}">${title}</a>`;
export const link = (url: string, title: string) =>
  `<a class="textlink" href="${url}" rel="noopener noreferrer" target="_blank">${title} ${ico("external")}</a>`;
export const sources = [
  [
    "AWS｜AI駆動開発ライフサイクル",
    "https://aws.amazon.com/jp/blogs/news/ai-driven-development-life-cycle/",
    "方法論とモブワーク",
  ],
  ["AWS Labs｜Getting Started", docs + "01-getting-started.md", "インストール・初期設定"],
  ["AWS Labs｜Onboarding", docs + "onboarding.md", "作業範囲と承認"],
  ["AWS Labs｜Phases and Stages", docs + "04-phases-and-stages.md", "工程と各ステージ"],
  ["AWS Labs｜Session Management", docs + "11-session-management.md", "中断と再開"],
  [
    `AWS Labs｜${workflowVersion}`,
    `https://github.com/awslabs/aidlc-workflows/releases/tag/${workflowVersion}`,
    "ステージ図解の対象版",
  ],
] as const;
export const phaseNames = ["初期化", "構想", "開始", "構築", "運用"];
export const phaseEn = ["Initialization", "Ideation", "Inception", "Construction", "Operation"];
const phaseIntro = [
  "記録先を整える",
  "目的を絞る",
  "要件を決める",
  "作って確かめる",
  "届けて改善する",
];
export const scene = (n: number) => `<span class="spot spot-${n}" aria-hidden="true"></span>`;
export const image = (no: string, alt: string) =>
  `<img class="stage-art" loading="lazy" width="406" height="406" src="./img/stage-${no.replace(".", "-")}.avif" alt="${esc(alt)}">`;
const group = (inner: string) => `<div class="group">${inner}</div>`;
const triples = (rows: [art: string, title: string, text: string][]) =>
  `<div class="trio">${rows.map(([art, t, p]) => `<section>${art.length === 1 ? scene(Number(art)) : image(art, "")}<h2>${t}</h2><p>${p}</p></section>`).join("")}</div>`;
const aside = (title: string, copy: string, href: string, label: string) =>
  `<aside class="tip">${ico("light")}<div><b>${title}</b>　${copy}</div>${jump(href, label)}</aside>`;
const trace = (rows: [title: string, text: string][]) =>
  `<ol class="trace">${rows.map(([t, p], i) => `<li><span>${i + 1}</span><div><h3>${t}</h3><p>${p}</p></div></li>`).join("")}</ol>`;
const compare = (a: [name: string, kind: string, lead: string, ...items: string[]][]) =>
  `<div class="pair">${a.map(([name, kind, lead, ...list], i) => `<section><div class="pairhead">${scene(i === 0 ? 0 : 3)}<div><small>${kind}</small><h2>${name}</h2></div></div><p>${lead}</p><ul>${list.map((it) => `<li>${it}</li>`).join("")}</ul></section>`).join("")}</div>`;
export const quote = (text: string, name: string) =>
  `<div class="snippet"><div><b>${name}</b><button data-copy>${ico("copy")}コピー</button></div><pre>${esc(text)}</pre></div>`;
const phases = () =>
  `<div class="phases">${phaseNames.map((n, i) => `<a href="#stage-${i}-1"><span class="phaseid">PHASE ${i}</span><svg class="art" aria-hidden="true"><use href="#ph${i}"/></svg><b>${n}</b><small>${phaseEn[i]}</small><p>${phaseIntro[i]}</p></a>`).join("")}</div>`;
const side = (visual: string, content: string) =>
  `<div class="split"><div class="visual">${visual}</div><div>${content}</div></div>`;
export const limits = (
  existing = false,
) => `<div class="matrix-scroll"><table class="matrix"><thead><tr><th>商品小計</th><th>4,999円</th><th>5,000円</th><th>5,001円</th></tr></thead><tbody>
<tr><th>${existing ? "変更前" : "「超える」"}</th><td>有料</td><td><strong>有料</strong></td><td>無料</td></tr>
<tr><th>${existing ? "変更後" : "「以上」"}</th><td>有料</td><td><strong>無料</strong></td><td>無料</td></tr></tbody></table></div>`;

type Lesson = [id: string, title: string, lead: string, body: string];
export const lessons: Lesson[] = [
  [
    "basics",
    "AI-DLCとは？",
    "AIが進め方を提案し、人が重要な判断をする開発手法です。送料の変更を例に、役割を見てみましょう。",
    triples([
      ["1", "人が目的を伝える", "「商品小計が5,000円以上なら、送料を無料にしたい」と伝えます。"],
      [
        "2",
        "AIが計画を提案する",
        "金額に含める費用を質問し、送料の計算とテストの進め方を提案します。",
      ],
      [
        "4",
        "人が確かめる",
        "5,000円ちょうどの注文も無料になるかを確認し、合意した条件を残します。",
      ],
    ]) +
      aside(
        "AI-Driven Development Life Cycle",
        "この流れを要件、設計、実装、運用でも繰り返します。",
        "sources",
        "出典を見る",
      ),
  ],
  [
    "lifecycle",
    "開発の全体像をつかむ",
    "AWSの概説は「開始・構築・運用」の3段階です。実践ツールの一つである aidlc-workflows では、準備と構想を含む5つのフェーズで進めます。",
    phases() +
      `<p class="caption">フェーズを選ぶと、その工程の最初のステージを読めます。</p>` +
      aside(
        "フェーズとステージ",
        "フェーズは工程のまとまり、ステージはその中の個別作業です。対象の作業や設定によって省かれるものがあります。",
        "atlas",
        "全33ステージ",
      ),
  ],
  [
    "mob",
    "モブワークで判断をそろえる",
    "関係者が一つの画面を見て、AIの提案を一緒に検討する進め方です。毎回全員が参加する必要はありません。",
    side(
      '<img src="./img/team.webp" alt="開発者と業務担当、テスト担当が同じ画面を確認している様子" width="740" height="493" loading="lazy">',
      trace([
        [
          "要件を決める場面",
          "開発者がAI案を映し、仕様を決める人が「5,000円ちょうども無料」と答えます。",
        ],
        ["設計・実装の場面", "技術担当が変更箇所を確認し、テスト担当が境界の前後を検証します。"],
        ["その場を離れる前に", "判断理由、未決事項、次に確認する人を一つの記録に残します。"],
      ]),
    ) +
      aside(
        "今の手順との違い",
        "仕様の解釈を実装後のレビューまで持ち越さず、提案の段階で具体例と照らし合わせます。",
        "record",
        "記録の書式",
      ),
  ],
  [
    "ready",
    "小さく始める準備をする",
    "最初は、挙動をすぐに確認できて元に戻しやすい変更を選びます。決まっている項目にチェックを入れてください。",
    `<div class="ready"><div class="choices">${readiness.map(([key, label], i) => `<label><input type="checkbox" data-check="${i}"><span><b>${key}</b>${label}</span></label>`).join("")}</div><aside>${scene(0)}<strong id="count">0 / 4</strong><div role="status" id="advice">${readiness[0][2]}</div>${jump("plan", "試行計画の書式")}</aside></div><p class="caption">選択はこのページ内でのみ保持します。チェック結果は組織や案件の利用承認を兼ねません。</p>`,
  ],
  [
    "paths",
    "新規開発と既存改修の違い",
    "AI-DLCを初めて使うときも、作業対象に合わせて出発点を選べます。同じ送料機能で、最初に集める情報を比べます。",
    compare([
      [
        "新規開発",
        "Greenfield",
        "買い物かごに初めて送料を表示します。",
        "最小の利用場面を決める",
        "金額の入力と表示結果を例にする",
        "決済や会員機能は対象外にする",
      ],
      [
        "既存改修",
        "Brownfield",
        "既存の「5,000円超」を「5,000円以上」に変えます。",
        "変更前の挙動をテストで記録する",
        "料金計算を利用している画面を調べる",
        "他の割引が変わらないことを確かめる",
      ],
    ]) +
      aside(
        "二つの通し例",
        "依頼から次の担当者への引き継ぎまでを、開発の種類別に読めます。",
        "examples",
        "作例を見る",
      ),
  ],
  [
    "setup",
    "作業環境を整える",
    "ここでは、ターミナルで aidlc-workflows を設定し、Claude Code で依頼する例を紹介します。利用するツールに合わせて公式の手順を確認してください。",
    side(
      `<div>${image("0.1", "作業用フォルダーの準備")}${link(sources[1][1], "公式の導入手順")}</div>`,
      group(
        trace([
          [
            "環境を準備する",
            "利用を許可された開発ツールにサインインし、公式手順でOSに合うCLIを導入します。",
          ],
          [
            "作業場所を確認する",
            "対象フォルダーを開き、作業前の状態に戻せることを確認します。新規なら空の作業用フォルダーを使います。",
          ],
          [
            "設定し、診断を読む",
            "下のコマンドを順番に実行します。失敗を解消し、警告の影響を確認してから依頼へ進みます。",
          ],
        ]) + quote("aidlc config --harness claude\naidlc doctor", "ターミナルで実行"),
      ),
    ) +
      `<p class="caption">ほかの環境では ${link("https://github.com/awslabs/aidlc-workflows", "対応ツール別の設定")} を確認してください。既存の設定がある場合は先に診断結果を確認します。</p>`,
  ],
  [
    "intent",
    "最初の依頼を組み立てる",
    "何のために、どこまで変え、どうなれば完了かを伝えます。ここでは一つの依頼の目的を Intent と呼びます。",
    side(
      `<div>${scene(2)}<h2>目的・範囲・完了条件</h2></div>`,
      group(
        quote(
          "/aidlc 買い物かごで送料が分かるようにしたいです。\n商品小計が5,000円以上なら送料無料にします。\n割引計算と決済処理は変更しません。\nまず現在の仕組みと、影響する画面を調べてください。\n実装前に、不明点とテスト計画を提示してください。",
          "既存改修の依頼例 · Claude Code",
        ) +
          "<p>前提資料があれば、どれを優先するかも伝えます。判断できないことは仮定として明記してもらいます。</p>",
      ),
    ) +
      aside(
        "進め方の選択",
        "作業範囲（Scope）を確認し、試作、機能追加、不具合修正などの目的に合う手順を選びます。",
        "stage-1-4",
        "範囲の決め方",
      ),
  ],
  [
    "criteria",
    "境界の数字で、解釈の違いを見つける",
    "「5,000円を超える」と「5,000円以上」の違いは、ちょうど5,000円の注文に現れます。前後の金額も並べると、変更範囲がはっきりします。",
    limits() +
      trace([
        [
          "条件の意味を確かめる",
          "送料を含めない商品小計で判断します。クーポンの扱いが未決なら、先に仕様を決める人に確認します。",
        ],
        [
          "判断を受入条件にする",
          "4,999円は有料、5,000円と5,001円は無料。この3件を実装後のテストにも使います。",
        ],
      ]) +
      aside(
        "受入条件",
        "利用者にとって正しい動きかどうかを、具体的な入力と期待結果で確かめる基準です。",
        "stage-2-4",
        "利用者の視点",
      ),
  ],
  [
    "plan-review",
    "計画を確認してから実装に移る",
    "AIが整理した計画を読み、未決事項を解消します。合意できない場合は、理由と修正内容を伝えてもう一度確かめます。",
    triples([
      ["1.4", "変更の範囲", "送料を判定する関数と表示箇所を変更します。決済の仕様は変更しません。"],
      ["2.9", "実装の順番", "判定と表示を小さく分け、どの時点で一緒に動作確認するかを決めます。"],
      ["3.6", "完了の根拠", "境界3件、既存の割引、画面表示のテストを誰が確認するか決めます。"],
    ]) +
      aside(
        "承認の範囲",
        "計画への合意は実装開始の判断です。コードのマージや公開は、それぞれの手順で判断します。",
        "record",
        "判断を記録する",
      ),
  ],
  [
    "unit",
    "作業を分けて、届ける単位にまとめる",
    "Unit は実装する作業のまとまりです。関連するUnitを組み合わせ、利用者にどこまで届けるかを決めたまとまりを Bolt と呼びます。",
    `<div class="bolt"><span class="eyebrow">Bolt　買い物かごに送料を表示する</span><div class="unitline"><section><small>Unit A</small><h2>送料を判定する</h2><p>商品小計から有料・無料を返す</p></section><span>判定結果を渡す</span><section><small>Unit B</small><h2>結果を表示する</h2><p>無料のとき「送料無料」と表示する</p></section></div><strong>完了条件　金額を変えると正しい送料に切り替わる</strong></div>` +
      aside(
        "分け方の目安",
        "別々に確かめる価値があるかで考えます。条件を1行直すだけなら、一つのUnitでも構いません。",
        "stage-2-7",
        "Unitの詳細",
      ),
  ],
  [
    "build",
    "テスト結果を、依頼した条件に戻して読む",
    "コードとテストの両方を確認します。テストが通っても、調べていない条件の動作は分かりません。",
    triples([
      [
        "3.5",
        "差分を読む",
        "送料の判定を変更したことに加え、決済や割引に意図しない編集がないかを見ます。",
      ],
      [
        "3.6",
        "結果を比較する",
        "境界の3件を実行し、変更前と後を照合します。未実行の項目は未確認として残します。",
      ],
      [
        "3.7",
        "繰り返し確認する",
        "変更のたびに同じテストが動くようにCIに組み込み、失敗時の確認者を決めます。",
      ],
    ]) +
      aside(
        "既存改修の例",
        "5,000円ちょうどのケースが変更前に失敗し、変更後に通ることも確かめます。",
        "case-change",
        "記録例を見る",
      ),
  ],
  [
    "review",
    "計画・コード・公開を別々に確認する",
    "AIとのやり取りで合意したことが、実際の変更内容と一致しているかを照合します。",
    side(
      image("2.9", "成果物と計画を見比べる様子"),
      trace([
        [
          "仕様と計画の承認",
          "業務担当が対象と受入条件を確かめます。後から見返せるよう理由も記録します。",
        ],
        [
          "コードレビューとマージ",
          "レビュアーが差分、影響範囲、テスト結果を確認し、既存のレビュー規則に従います。",
        ],
        [
          "公開の判断",
          "公開担当が反映先、戻し方、監視方法を確認します。権限を持つ人が実施を判断します。",
        ],
      ]),
    ) +
      aside(
        "Pull Request（PR）",
        "提案したコード変更を他の人が確認する場です。利用中の開発環境に合わせて読み替えてください。",
        "faq-review",
        "FAQを見る",
      ),
  ],
  [
    "release",
    "公開後に、使える状態を確かめる",
    "本番に反映する変更なら、実装の前から公開条件と戻し方を計画します。公開を含まない試行は、検証結果と残課題を記録します。",
    triples([
      ["4.1", "公開前", "反映する版と対象環境、実施者、直前の版に戻せる条件を確認します。"],
      [
        "4.4",
        "公開直後",
        "送料の表示と注文時の請求額が一致するか、計算エラーが増えていないかを見ます。",
      ],
      [
        "4.5",
        "異常が出たら",
        "誤請求の恐れがあればチームの手順に沿って影響を止め、責任者と復旧を進めます。",
      ],
    ]) +
      aside(
        "運用を含む場合",
        "出荷してよいかを決める条件と、公開後に問題がないと判断する条件の両方を残します。",
        "stage-4-1",
        "運用の詳細",
      ),
  ],
  [
    "resume",
    "別の担当者が再開できるようにする",
    "中断する前に、どこまで終わり、次に誰が何をするかを記録します。作業を再開するときは、記録と実際のファイルを照合します。",
    side(
      image("0.3", "作業の状態を記録する様子"),
      group(
        quote(
          "目的：5,000円以上の注文を送料無料にする\n合意：送料を除く商品小計で判定する\n完了：境界3件のテストが成功\n未確認：クーポン併用時の表示\n次の担当：開発Bが画面テストを実施",
          "引き継ぎの記入例",
        ) +
          "<p>同じ作業場所を開き、依頼の記録、最後の判断、未反映の差分を確かめます。続行候補が複数あれば、目的の依頼を選びます。</p>",
      ),
    ) +
      aside(
        "再開できないとき",
        "未回答の質問、承認待ち、作業場所の違いの順に切り分けます。",
        "faq-resume",
        "再開のFAQ",
      ),
  ],
  [
    "next",
    "次の一件でも使うかを決める",
    "時間だけで判断せず、手戻りや不具合、確認にかかった手間も見ます。同じチームの似た変更と比べ、次の進め方を一つ選びます。",
    triples([
      [
        "4",
        "続ける",
        "担当が替わっても、記録を見て同じ品質で進められた。次の変更でも手順を使います。",
      ],
      ["3", "手順を変える", "転記が増えた。記録先を一つにし、次の変更で負担が減るか確かめます。"],
      ["5", "いったん止める", "品質や利用条件に懸念が残った。元の手順に戻し、再開条件を決めます。"],
    ]) +
      aside(
        "ここまでの学びを使う",
        "試行計画と記録用の書式を、チームのチケットやドキュメントに持ち帰りましょう。",
        "templates",
        "書式を開く",
      ),
  ],
];
