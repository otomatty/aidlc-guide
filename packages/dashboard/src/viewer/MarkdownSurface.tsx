import {
  InfoIcon,
  LightbulbIcon,
  type LucideIcon,
  MessageSquareWarningIcon,
  OctagonAlertIcon,
  TriangleAlertIcon,
} from "lucide-react";
import {
  getDefaults,
  lexer,
  type MarkedToken,
  type Token,
  Tokenizer,
  type Tokens,
  type TokensList,
  walkTokens,
} from "marked";
import { ANSWER_PREFIX } from "@andon/shared-types";
import { Component, type ErrorInfo, Fragment, memo, type ReactNode, useMemo } from "react";
import { canOpenDocsInIde, openFileInIde, safeHref } from "@/services/docs.ts";
import { CodeBlock } from "./CodeBlock.tsx";
import { type EvidenceMarkers, evidenceMarkers, type MarkdownEvidence } from "./evidence.ts";
import { parseFileRef } from "./file-ref.ts";
import { DocumentPathContext, MarkdownImage } from "./LocalSvgImage.tsx";
import { MermaidBlock } from "./MermaidBlock.tsx";
import { PlainPreview } from "./PlainPreview.tsx";

/**
 * **The data-contract boundary of ADR-05.** Everything outside this file sees
 * only the Markdown, edit contract and optional evidence lines; the renderer is not
 * observable from the props, and swapping it touches this file alone.
 *
 * The renderer currently behind the contract is a token→React mapping over
 * `marked`'s lexer — see code-summary.md D-1 for the measured evidence that
 * rejected Milkdown/Crepe. `marked.parse()` (which produces an HTML string) is
 * **never** called: only `lexer()`, whose output is turned into React elements.
 * That is what makes S-AV-3 structural rather than a review rule — there is no
 * HTML string anywhere on this path to inject.
 */

/** business-logic-model.md データ契約. */
export interface EditableSpec {
  /** 1-based line numbers of the `[Answer]:` lines in this artifact. */
  answerLines: number[];
}

export interface MarkdownSurfaceProps {
  markdown: string;
  editable: EditableSpec | null;
  /** Source lines verified against this exact Markdown revision by the caller. */
  evidence?: MarkdownEvidence;
  /**
   * The record-relative path of this document, when it is an artifact read through
   * `GET /api/artifact`. With it, an SVG the document embeds from its own folder is shown as a
   * diagram (see local-image.ts); without it, every image stays its alt text.
   */
  documentPath?: string;
  /**
   * The commit half of the contract. The read-only renderer never calls it —
   * `AnswerEditor` owns editing (frontend-components.md hierarchy) — but it
   * stays on the boundary so a future editable renderer has one seam to use
   * and no other file changes. See code-summary.md D-3.
   */
  onEdit?: (line: number, value: string) => void;
}

/**
 * P-AV-5: above this, no rich render is even attempted. Measured in UTF-16
 * code units, which under-counts UTF-8 bytes for CJK — i.e. it trips *earlier*
 * than a byte threshold would, which is the safe direction for a cost guard.
 */
export const PLAIN_PREVIEW_LIMIT = 1_000_000;

const HTML_COMMENT = /^\s*<!--[\s\S]*-->\s*$/;

/* ------------------------------ inline ------------------------------ */

/**
 * FR-6.1 addendum: a code span that names a file becomes a jump to that file.
 * The detection is `parseFileRef`'s (a leaf module, so it is testable on its
 * own); what stays here is the glue, the same way the mermaid *fence detection*
 * stays here — a renderer swap replaces this file and keeps both rules.
 *
 * Rendered as a `<button>`, not an `<a>`: there is no URL involved. The href
 * that would carry a workspace path is exactly the `file:` scheme `safeHref`
 * refuses (S-UI-4), and the host resolves the path anyway.
 *
 * `plain` is set for a span inside a link — ``[`packages/foo.ts`](docs/foo)``.
 * A button inside an anchor is invalid nested interactive content, and clicking
 * it would both post `open-file` *and* follow the anchor, navigating the webview
 * away. The link is the author's own destination and it wins.
 */
function CodeSpan({ text, plain }: { text: string; plain: boolean }): ReactNode {
  const ref = plain ? null : parseFileRef(text);
  // Only the IDE host can focus a line in an editor. Over the browser transport
  // (Mob mode) the span stays plain rather than offering a jump nothing can do.
  if (ref === null || !canOpenDocsInIde()) return <code>{text}</code>;
  return (
    <code>
      <button
        type="button"
        className="viewer__file-ref"
        title={`エディタで開く: ${text}`}
        onClick={() => {
          openFileInIde(ref);
        }}
      >
        {text}
      </button>
    </code>
  );
}

/**
 * `Token` is `MarkedToken | Generic`. Generic is open (`type: string`), so a
 * switch on `Token` can never be exhaustive. Narrow first; unknown extensions
 * must not dump `raw` (that re-leaks markdown source).
 */
function isMarkedToken(token: Token): token is MarkedToken {
  switch (token.type) {
    case "blockquote":
    case "br":
    case "checkbox":
    case "code":
    case "codespan":
    case "def":
    case "del":
    case "em":
    case "escape":
    case "heading":
    case "hr":
    case "html":
    case "image":
    case "link":
    case "list":
    case "list_item":
    case "paragraph":
    case "space":
    case "strong":
    case "table":
    case "text":
      return true;
    default:
      return false;
  }
}

function genericFallback(token: Token, key: string): ReactNode {
  const text = "text" in token && typeof token.text === "string" ? token.text : null;
  return text === null ? null : <Fragment key={key}>{text}</Fragment>;
}

/** `inLink` rides down the recursion so a code span knows an anchor encloses it. */
function inlineMarked(token: MarkedToken, key: string, inLink: boolean): ReactNode {
  switch (token.type) {
    case "strong":
      return <strong key={key}>{inline(token.tokens, inLink)}</strong>;
    case "em":
      return <em key={key}>{inline(token.tokens, inLink)}</em>;
    case "del":
      return <del key={key}>{inline(token.tokens, inLink)}</del>;
    case "codespan":
      return <CodeSpan key={key} text={token.text} plain={inLink} />;
    case "br":
      return <br key={key} />;
    case "link": {
      // Same allow-list the header links go through (S-UI-4): an artifact is
      // a document a human wrote, which is not a reason to open `javascript:`.
      const href = safeHref(token.href);
      // A refused href renders no anchor, so a code span inside it is not
      // enclosed by anything and may still be a jump.
      return href === null ? (
        <Fragment key={key}>{inline(token.tokens, inLink)}</Fragment>
      ) : (
        <a key={key} href={href} rel="noopener noreferrer">
          {inline(token.tokens, true)}
        </a>
      );
    }
    case "image":
      // An <img> pointed at the document's address would be a network fetch driven by document
      // content. Only an SVG beside an artifact is shown, read through the artifact API and
      // handed to the <img> as data; any other image is its alt text.
      return <MarkdownImage key={key} href={token.href} alt={token.text} />;
    case "text":
      return token.tokens === undefined ? (
        <Fragment key={key}>{token.text}</Fragment>
      ) : (
        <Fragment key={key}>{inline(token.tokens, inLink)}</Fragment>
      );
    case "escape":
      return <Fragment key={key}>{token.text}</Fragment>;
    case "html":
      // Inline HTML is source text, never parsed (S-AV-3). Block HTML is
      // handled in `blockMarked`.
      return <Fragment key={key}>{token.raw}</Fragment>;
    case "space":
    case "heading":
    case "code":
    case "table":
    case "list":
    case "list_item":
    case "blockquote":
    case "hr":
    case "paragraph":
    case "def":
    // Dropped by `withoutTaskCheckboxes`; the List draws the box from the item.
    case "checkbox":
      return null;
    default: {
      const _exhaustive: never = token;
      return _exhaustive;
    }
  }
}

function inline(tokens: readonly Token[], inLink = false): ReactNode[] {
  return tokens.map((token, index) => {
    const key = `${token.type}-${index}`;
    return isMarkedToken(token) ? inlineMarked(token, key, inLink) : genericFallback(token, key);
  });
}

/* ------------------------------- blocks ------------------------------ */

function Table({ table, markers }: { table: Tokens.Table; markers?: EvidenceMarkers }): ReactNode {
  return (
    <div className="viewer__table-scroll">
      <table className="viewer__table">
        <thead>
          <tr {...markers?.attributes(table.header)}>
            {table.header.map((cell, index) => (
              // oxlint-disable-next-line shadcn/no-inline-styles -- alignment comes from the markdown table
              <th key={index} scope="col" style={{ textAlign: cell.align ?? undefined }}>
                {inline(cell.tokens)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr key={rowIndex} {...markers?.attributes(row)}>
              {row.map((cell, index) => (
                // oxlint-disable-next-line shadcn/no-inline-styles -- alignment comes from the markdown table
                <td key={index} style={{ textAlign: cell.align ?? undefined }}>
                  {inline(cell.tokens)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function List({ list, markers }: { list: Tokens.List; markers?: EvidenceMarkers }): ReactNode {
  const items = list.items.map((item, index) => (
    <li
      key={index}
      className={item.task ? "viewer__task-item" : undefined}
      {...markers?.attributes(item)}
    >
      {item.task ? <input type="checkbox" checked={item.checked === true} readOnly /> : null}
      {item.loose ? looseItemBlocks(item.tokens, markers) : blocks(item.tokens, markers)}
    </li>
  ));
  return list.ordered ? (
    <ol start={list.start === "" ? undefined : list.start}>{items}</ol>
  ) : (
    <ul>{items}</ul>
  );
}

/** CommonMark loose items wrap `text` in <p>; tight items do not. */
function looseItemBlocks(tokens: readonly Token[], markers?: EvidenceMarkers): ReactNode[] {
  return tokens.map((token, index) => {
    const key = `${token.type}-${index}`;
    if (isMarkedToken(token) && token.type === "text") {
      return (
        <p key={key} {...markers?.attributes(token)}>
          {token.tokens === undefined ? token.text : inline(token.tokens)}
        </p>
      );
    }
    return block(token, key, markers);
  });
}

function Heading({
  heading,
  markers,
}: {
  heading: Tokens.Heading;
  markers?: EvidenceMarkers;
}): ReactNode {
  const children = inline(heading.tokens);
  const attributes = markers?.attributes(heading);
  // The panel already owns <h2>; artifact headings start one level below so the
  // document outline stays monotonic (a11y checklist 1.3.1).
  switch (Math.min(heading.depth, 4)) {
    case 1:
      return <h3 {...attributes}>{children}</h3>;
    case 2:
      return <h4 {...attributes}>{children}</h4>;
    case 3:
      return <h5 {...attributes}>{children}</h5>;
    default:
      return <h6 {...attributes}>{children}</h6>;
  }
}

/* ------------------------------ callouts ----------------------------- */

type CalloutKind = "note" | "tip" | "important" | "warning" | "caution";

const CALLOUTS: Record<CalloutKind, { title: string; Icon: LucideIcon }> = {
  note: { title: "注記", Icon: InfoIcon },
  tip: { title: "ヒント", Icon: LightbulbIcon },
  important: { title: "重要", Icon: MessageSquareWarningIcon },
  warning: { title: "警告", Icon: TriangleAlertIcon },
  caution: { title: "注意", Icon: OctagonAlertIcon },
};

/**
 * GitHub alert syntax: the marker must stand alone on the quote's first line.
 * `> [!NOTE] text` is an ordinary quote on GitHub too, so it stays one here.
 */
const CALLOUT_MARKER = /^\[!(note|tip|important|warning|caution)\][\t ]*(?:\n|$)/i;
/** The same marker as it appears in the paragraph's first inline text token. */
const CALLOUT_HEAD = /^\[!(note|tip|important|warning|caution)\][\t ]*(\n|$)/i;

interface Callout {
  kind: CalloutKind;
  /** The quote's first paragraph with the marker removed, or null if it held only the marker. */
  lead: { source: Tokens.Paragraph; tokens: Token[] } | null;
  rest: Token[];
}

function readCallout(quote: Tokens.Blockquote): Callout | null {
  const [first, ...rest] = quote.tokens;
  if (first?.type !== "paragraph") return null;
  const paragraph = first as Tokens.Paragraph;
  const match = CALLOUT_MARKER.exec(paragraph.text);
  const head = paragraph.tokens[0];
  // The marker always lexes into the leading plain-text token; anything else
  // (an escape, a nested token) means the author wrote something that only
  // looks like a marker, and the quote is left as written.
  if (match === null || head?.type !== "text" || "tokens" in head) return null;
  const headText = (head as Tokens.Text).text;
  const kind = (match[1] ?? "").toLowerCase() as CalloutKind;
  const headMatch = CALLOUT_HEAD.exec(headText);
  if (headMatch === null || (headMatch[1] ?? "").toLowerCase() !== kind) return null;
  const remainder = headText.slice(headMatch[0].length);
  let following = paragraph.tokens.slice(1);
  // `[!NOTE]␠␠⏎` lexes as the marker text followed by a hard break, so the
  // head token ends at the marker. The break belongs to the marker line.
  if (headMatch[2] === "" && following.length > 0) {
    if (following[0]?.type !== "br") return null;
    following = following.slice(1);
  }
  const tokens: Token[] = [
    ...(remainder === "" ? [] : [{ ...head, raw: remainder, text: remainder }]),
    ...following,
  ];
  return { kind, lead: tokens.length === 0 ? null : { source: paragraph, tokens }, rest };
}

function Callout({ callout, markers }: { callout: Callout; markers?: EvidenceMarkers }): ReactNode {
  const { title, Icon } = CALLOUTS[callout.kind];
  return (
    <div role="note" className="viewer__callout" data-callout={callout.kind}>
      <p className="viewer__callout-title">
        <Icon aria-hidden="true" />
        {title}
      </p>
      {callout.lead === null ? null : (
        // Evidence is keyed on the lexer's own paragraph token, so a citation
        // of these lines still lands on the body even though its text changed.
        <p {...markers?.attributes(callout.lead.source)}>{inline(callout.lead.tokens)}</p>
      )}
      {blocks(callout.rest, markers)}
    </div>
  );
}

function blockMarked(token: MarkedToken, key: string, markers?: EvidenceMarkers): ReactNode {
  switch (token.type) {
    case "space":
      return null;
    case "heading":
      return <Heading key={key} heading={token} markers={markers} />;
    case "code": {
      // FR-6.3: the fence detection lives here, and all MermaidBlock ever
      // receives is the fence body — the glue survives a renderer swap.
      if (token.lang?.trim().toLowerCase() === "mermaid") {
        const attributes = markers?.attributes(token);
        if (attributes?.["data-doc-evidence"] === undefined) {
          return <MermaidBlock key={key} code={token.text} />;
        }
        return (
          <div key={key} {...attributes}>
            <MermaidBlock code={token.text} />
          </div>
        );
      }
      return (
        <CodeBlock
          key={key}
          code={token.text}
          lang={token.lang}
          evidenceAttributes={markers?.attributes(token)}
        />
      );
    }
    case "table":
      return <Table key={key} table={token} markers={markers} />;
    case "list":
      return <List key={key} list={token} markers={markers} />;
    case "blockquote": {
      const callout = readCallout(token);
      return callout === null ? (
        <blockquote key={key}>{blocks(token.tokens, markers)}</blockquote>
      ) : (
        <Callout key={key} callout={callout} markers={markers} />
      );
    }
    case "hr":
      return <hr key={key} />;
    case "html":
      // Comments carry machine markers (`<!-- cid:… -->`) and are noise on
      // screen; any other HTML is shown as source, never parsed.
      return HTML_COMMENT.test(token.raw) ? null : (
        <pre key={key} className="viewer__raw" {...markers?.attributes(token)}>
          <code>{token.raw}</code>
        </pre>
      );
    case "paragraph":
      return (
        <p key={key} {...markers?.attributes(token)}>
          {inline(token.tokens)}
        </p>
      );
    case "text":
      // Tight list items are CommonMark `text`, not `paragraph`. Walk the
      // already-lexed inline tokens; do not wrap in <p> (that is loose-list).
      return markers?.attributes(token)["data-doc-evidence"] ? (
        <span key={key} {...markers.attributes(token)}>
          {token.tokens === undefined ? token.text : inline(token.tokens)}
        </span>
      ) : (
        <Fragment key={key}>
          {token.tokens === undefined ? token.text : inline(token.tokens)}
        </Fragment>
      );
    case "def":
    // Dropped by `withoutTaskCheckboxes`; the List draws the box from the item.
    case "checkbox":
      return null;
    case "list_item":
      return <Fragment key={key}>{blocks(token.tokens, markers)}</Fragment>;
    case "strong":
    case "em":
    case "del":
    case "codespan":
    case "br":
    case "link":
    case "image":
    case "escape":
      return <Fragment key={key}>{inlineMarked(token, key, false)}</Fragment>;
    default: {
      const _exhaustive: never = token;
      return _exhaustive;
    }
  }
}

/**
 * marked 17+ lexes a task item's `[x] ` marker as a `checkbox` token: ahead of a
 * tight item's text, or inline at the start of a loose item's first paragraph,
 * whose raw and text then still begin with the marker. The List draws the box
 * from `item.task` / `item.checked`, and evidence maps source lines by matching
 * raw text against `item.text`, which never contains the marker. Drop the token
 * and the marker so both see only the item's own content.
 */
function withoutTaskCheckboxes(tokens: TokensList): TokensList {
  walkTokens(tokens, (token) => {
    if (token.type !== "list_item" || !(token as Tokens.ListItem).task) return;
    const item = token as Tokens.ListItem;
    const first = item.tokens[0];
    if (first?.type === "checkbox") {
      item.tokens.shift();
      return;
    }
    if (first?.type !== "paragraph" && first?.type !== "text") return;
    const content = first as Tokens.Paragraph | Tokens.Text;
    const marker = content.tokens?.[0];
    if (marker?.type !== "checkbox") return;
    content.tokens?.shift();
    if (content.raw.startsWith(marker.raw)) content.raw = content.raw.slice(marker.raw.length);
    if (content.text.startsWith(marker.raw)) content.text = content.text.slice(marker.raw.length);
  });
  return tokens;
}

function block(token: Token, key: string, markers?: EvidenceMarkers): ReactNode {
  return isMarkedToken(token) ? blockMarked(token, key, markers) : genericFallback(token, key);
}

function blocks(tokens: readonly Token[], markers?: EvidenceMarkers): ReactNode[] {
  return tokens.map((token, index) => block(token, `${token.type}-${index}`, markers));
}

// In question files an answer like "[Answer]: A" is content. CommonMark
// otherwise consumes it (and any repeated answers) as a link definition.
// A local tokenizer leaves code blocks, source lines and other documents alone.
class QuestionTokenizer extends Tokenizer {
  override def(source: string): Tokens.Def | undefined {
    return source.startsWith(ANSWER_PREFIX) ? undefined : super.def(source);
  }
}

function Rendered({
  markdown,
  evidence,
  questions,
}: {
  markdown: string;
  evidence?: MarkdownEvidence;
  questions: boolean;
}): ReactNode {
  // Re-lexing a full document (up to PLAIN_PREVIEW_LIMIT) on unrelated store
  // dispatches is the dashboard's single biggest render cost — memoise on the
  // text itself (≤2s change-reflect budget, NFR-3).
  const source = useMemo(() => markdown.replace(/\r\n?/g, "\n"), [markdown]);
  const tokens = useMemo(
    () =>
      withoutTaskCheckboxes(
        lexer(
          source,
          questions ? { ...getDefaults(), tokenizer: new QuestionTokenizer() } : undefined,
        ),
      ),
    [source, questions],
  );
  const startLine = evidence?.startLine;
  const endLine = evidence?.endLine;
  const label = evidence?.label;
  const tree = useMemo(
    () =>
      blocks(
        tokens,
        evidenceMarkers(
          source,
          tokens,
          startLine === undefined || endLine === undefined
            ? undefined
            : { startLine, endLine, label },
        ),
      ),
    [source, tokens, startLine, endLine, label],
  );
  return <>{tree}</>;
}

/* ---------------------------- the boundary --------------------------- */

interface BoundaryState {
  crashed: boolean;
}

/**
 * D3 error(b): a renderer that throws on some artifact must degrade to plain
 * text, not take the panel down. The caller never learns it happened — the
 * props contract is unchanged either way.
 */
class RenderBoundary extends Component<{ markdown: string; children: ReactNode }, BoundaryState> {
  state: BoundaryState = { crashed: false };

  static getDerivedStateFromError(): BoundaryState {
    return { crashed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error("[markdown-surface]", error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.crashed) {
      return (
        <PlainPreview
          markdown={this.props.markdown}
          note="リッチ表示できないため素のテキストで表示しています"
        />
      );
    }
    return this.props.children;
  }
}

function MarkdownSurfaceImpl({
  markdown,
  editable,
  evidence,
  documentPath,
}: MarkdownSurfaceProps): ReactNode {
  if (markdown.length > PLAIN_PREVIEW_LIMIT) {
    return (
      <PlainPreview
        markdown={markdown}
        note="サイズが大きいため素のテキストで表示しています（1MB 超）"
      />
    );
  }

  return (
    <div
      className="viewer__surface"
      data-testid="markdown-surface"
      // Static content: read-only-ness is structural (no contenteditable, no
      // form control anywhere in the rendered tree) rather than announced.
      // `aria-readonly` is not a supported attribute on a generic region and
      // the jsx-a11y lint rule rightly rejects it — see code-summary.md D-4. The
      // `[Answer]:` lines are edited through AnswerEditor's labelled fields.
      data-readonly="true"
      data-answer-lines={editable === null ? undefined : editable.answerLines.join(",")}
    >
      <RenderBoundary markdown={markdown}>
        <DocumentPathContext.Provider value={documentPath ?? null}>
          <Rendered
            markdown={markdown}
            evidence={evidence}
            questions={documentPath?.endsWith("-questions.md") === true}
          />
        </DocumentPathContext.Provider>
      </RenderBoundary>
    </div>
  );
}

/**
 * `memo` holds only if callers keep `editable` referentially stable for the
 * same answer-line set — the viewer memoises it (see viewer/index.tsx).
 */
export const MarkdownSurface = memo(MarkdownSurfaceImpl);
