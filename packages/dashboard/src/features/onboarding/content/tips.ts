import type { OnboardingArea } from "@andon/shared-types";

/**
 * One short tip per screen, shown on the first visit until closed. Each links
 * to the extension guide that explains the screen in full (docs/guides).
 */
export const AREA_TIPS: Record<OnboardingArea, { text: string; guide?: string }> = {
  home: {
    text: "工程を選ぶと、承認前に確認することと成果物が開きます。案件は左上で切り替えられます。ドキュメントは右上のメニューから開けます。",
  },
  stage: {
    text: "出力名を押すと成果物が開きます。「Open in Docs」で工程の解説を読めます。承認や修正の依頼は AI-DLC のチャットで伝えてください。",
    guide: "reading-workflow.md",
  },
  docs: {
    text: "「ページを探す」でページ名から探すか、「はじめて読むなら」を上から順に読めます。目的別のカードからページを直接開けます。見つからないときは「AIに質問する」から、チャット画面で内蔵の文書をもとにAIへ質問できます。",
    guide: "asking-aidlc.md",
  },
  customization: {
    text: "チームのルールや工程を確認できます。「閲覧のみ」のときは、項目を開くと設定の原文が読めます。",
    guide: "customization.md",
  },
  effectiveness: {
    text: "案件ごとに、完了までの時間・承認待ち・差し戻し・品質チェックを比較できます。時間は記録からの推定で、人の実作業時間ではありません。",
    guide: "effectiveness.md",
  },
};
