export type CaptureKind =
  | "highlight"
  | "annotation"
  | "explanation"
  | "summary"
  | "translation"
  | "note";

export interface ParsedCaptureItem {
  id: string;
  kind: CaptureKind;
  quote: string;
  note: string;
  question: string;
  answer: string;
  textFragmentUrl: string;
}

export interface ParsedArticle {
  path: string;
  title: string;
  sourceUrl: string;
  urlKey: string;
  firstReadDate: string;
  updatedAt: number;
  items: ParsedCaptureItem[];
}

export interface ParseArticleOptions {
  path?: string;
  updatedAt?: number;
}

export interface FlashbackItem {
  articlePath: string;
  articleTitle: string;
  sourceUrl: string;
  firstReadDate: string;
  item: ParsedCaptureItem;
  score: number;
}

export interface PickFlashbacksOptions {
  count?: number;
  dateKey?: string;
}

type SectionType =
  | "highlights"
  | "annotations"
  | "explanations"
  | "summaries"
  | "translations"
  | "notes";

interface RawFrontmatter {
  fields: Record<string, string>;
  tags: string[];
  body: string;
}

interface RawArticleMarker {
  urlKey: string;
  sourceUrl: string;
  firstReadDate: string;
}

interface RawBlock {
  eventId: string;
  lines: string[];
}

const HTTP_PROTOCOL_RE = /^https?:\/\//i;
const ARTICLE_MARKER_RE = /^<!--\s*cf:art(?:icle)?\s+(.+?)\s*-->$/im;
const CATEGORY_MARKER_RE = /^<!--\s*cf:cat\s+([a-z]+)\s*-->$/i;
const SOURCE_MARKER_RE = /^<!--\s*cf:source\s*-->$/im;
const INDEX_MARKER_RE = /<!--\s*cf:idx\s+.+?\s*-->/i;
const EVENT_MARKER_RE = /^<!--\s*cf:([A-Za-z0-9_:.-]+)\s*-->$/;
const SOURCE_LINE_RE = /^>\s*(?:来源|source)\s*[:：]\s*(.+)$/im;
const QUESTION_BOLD_RE = /^\*\*(?:❓\s*|(?:Q|Question|问)\s*[:：]\s*)(.+?)\*\*$/i;
const QUESTION_PLAIN_RE = /^❓\s*(.+)$/;
const SUPPLEMENT_HEADING_RE = /^\*\*(?:我的补充|my note|supplement)\*\*$/i;
const ATTRIBUTION_LINE_RE = /^\*(?:由\s*\[ContextFlow|Captured with\s*\[ContextFlow)/i;
const STATUS_PLACEHOLDER_RE = /^⚠\s+/;

const PRIMARY_HEADING_MAP: Readonly<Record<string, SectionType>> = {
  高亮: "highlights",
  highlight: "highlights",
  highlights: "highlights",
  批注: "annotations",
  annotation: "annotations",
  annotations: "annotations",
  comments: "annotations",
  解释: "explanations",
  explanation: "explanations",
  explanations: "explanations",
  "ai insights": "explanations",
  速览: "summaries",
  摘要: "summaries",
  summary: "summaries",
  summaries: "summaries",
  overview: "summaries",
  翻译: "translations",
  translation: "translations",
  translations: "translations",
};

const SECONDARY_HEADING_MAP: Readonly<Record<string, SectionType>> = {
  总结: "notes",
  note: "notes",
  notes: "notes",
};

const CAT_KEY_MAP: Readonly<Record<string, SectionType>> = {
  comments: "annotations",
  highlights: "highlights",
  explain: "explanations",
  summary: "summaries",
  translate: "translations",
  note: "notes",
};

/**
 * Validates that a URL is strictly an http:// or https:// URL.
 * Rejects javascript:, data:, file:, vbscript:, relative paths, and malformed URLs.
 */
export function sanitizeHttpUrl(raw: string | undefined | null): string {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return "";

  const unwrapped = trimmed.startsWith("<") && trimmed.endsWith(">")
    ? trimmed.slice(1, -1).trim()
    : trimmed;

  if (!HTTP_PROTOCOL_RE.test(unwrapped)) return "";

  try {
    const parsed = new URL(unwrapped);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "";
    }
    return parsed.href;
  } catch {
    return "";
  }
}

function encodeFragmentPart(text: string): string {
  // Per W3C Scroll-To-Text-Fragment spec, hyphens have delimiter semantics
  // and must be percent-encoded alongside characters encoded by encodeURIComponent.
  return encodeURIComponent(text).replace(/-/g, "%2D");
}

function cleanQuoteForFragment(quote: string): string {
  return String(quote ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/^\s*>\s?/, ""))
    .join(" ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__|~~|`)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Builds a browser Text Fragment jump-back URL (`#:~:text=...`) from an article URL
 * and a highlighted passage. Safely caps long quotes into `start,end` fragments for
 * reliable Chrome/Edge/Safari/Firefox scroll-to-highlight matching.
 */
export function buildTextFragmentUrl(sourceUrl: string, quote: string): string {
  const safeUrl = sanitizeHttpUrl(sourceUrl);
  if (!safeUrl) return "";

  let cleanUrl = safeUrl;
  try {
    const parsed = new URL(safeUrl);
    parsed.hash = "";
    cleanUrl = parsed.href;
  } catch {
    return "";
  }

  const cleanedQuote = cleanQuoteForFragment(quote);
  const chars = Array.from(cleanedQuote);
  if (chars.length < 3) {
    return cleanUrl;
  }

  const words = cleanedQuote.split(" ").filter(Boolean);
  const isWordSpaced = words.length >= 10 && cleanedQuote.length / words.length < 18;
  const singleTermCharLimit = isWordSpaced ? 72 : 36;

  if (chars.length <= singleTermCharLimit && (!isWordSpaced || words.length <= 10)) {
    return `${cleanUrl}#:~:text=${encodeFragmentPart(cleanedQuote)}`;
  }

  let start = "";
  let end = "";

  if (isWordSpaced) {
    start = pickWordsWithinLimit(words, 5, 56, false);
    end = pickWordsWithinLimit(words, 5, 56, true);
  } else {
    start = chars.slice(0, 18).join("").trim();
    end = chars.slice(-18).join("").trim();
  }

  if (start && end && start.length + end.length < cleanedQuote.length) {
    return `${cleanUrl}#:~:text=${encodeFragmentPart(start)},${encodeFragmentPart(end)}`;
  }

  const fallback = chars.slice(0, 72).join("").trim();
  return `${cleanUrl}#:~:text=${encodeFragmentPart(fallback)}`;
}

function pickWordsWithinLimit(
  words: string[],
  maxWords: number,
  maxChars: number,
  fromEnd: boolean,
): string {
  const slice = fromEnd ? words.slice(-maxWords) : words.slice(0, maxWords);
  while (slice.length > 2 && slice.join(" ").length > maxChars) {
    if (fromEnd) {
      slice.shift();
    } else {
      slice.pop();
    }
  }
  return slice.join(" ").trim();
}

function unquoteYamlValue(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
    try {
      const parsed: unknown = JSON.parse(value);
      if (typeof parsed === "string") return parsed.trim();
    } catch {
      return value.slice(1, -1).trim();
    }
  }
  if (value.startsWith("'") && value.endsWith("'") && value.length >= 2) {
    return value.slice(1, -1).replace(/''/g, "'").trim();
  }
  return value;
}

function parseFrontmatter(text: string): RawFrontmatter {
  const fields: Record<string, string> = {};
  const tags: string[] = [];

  if (!text.startsWith("---\n") && text !== "---") {
    return { fields, tags, body: text };
  }

  const lines = text.split("\n");
  let closeIndex = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === "---") {
      closeIndex = i;
      break;
    }
  }

  if (closeIndex < 0) {
    return { fields, tags, body: text };
  }

  let inTagsList = false;
  for (let i = 1; i < closeIndex; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    if (inTagsList && /^\s*-\s+(.+)$/.test(line)) {
      const itemMatch = line.match(/^\s*-\s+(.+)$/);
      if (itemMatch) {
        const tag = unquoteYamlValue(itemMatch[1]).toLowerCase();
        if (tag) tags.push(tag);
      }
      continue;
    }

    const kvMatch = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!kvMatch) {
      inTagsList = false;
      continue;
    }

    const key = kvMatch[1].toLowerCase();
    const rawVal = kvMatch[2].trim();
    if (key === "tags") {
      if (rawVal.startsWith("[") && rawVal.endsWith("]")) {
        const inner = rawVal.slice(1, -1);
        for (const part of inner.split(",")) {
          const tag = unquoteYamlValue(part).toLowerCase();
          if (tag) tags.push(tag);
        }
        inTagsList = false;
      } else if (!rawVal) {
        inTagsList = true;
      } else {
        tags.push(unquoteYamlValue(rawVal).toLowerCase());
        inTagsList = false;
      }
      continue;
    }

    inTagsList = false;
    fields[key] = unquoteYamlValue(rawVal);
  }

  return {
    fields,
    tags,
    body: lines.slice(closeIndex + 1).join("\n"),
  };
}

function parseArticleMarker(body: string): RawArticleMarker | null {
  const match = body.match(ARTICLE_MARKER_RE);
  if (!match) return null;

  const payload = match[1].trim();
  if (!payload) return null;

  const attrs: Record<string, string> = {};
  const attrRe = /([A-Za-z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+))/g;
  let attrMatch: RegExpExecArray | null;
  let matchedAttrs = 0;
  while ((attrMatch = attrRe.exec(payload)) !== null) {
    matchedAttrs++;
    const key = attrMatch[1].toLowerCase();
    attrs[key] = (attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? "").trim();
  }

  if (matchedAttrs > 0) {
    const sourceUrl = sanitizeHttpUrl(attrs.source || attrs.url || "");
    const urlKey = attrs.urlkey || attrs.key || attrs.id || sourceUrl || payload;
    const firstReadDate = attrs.first_read || attrs.firstread || attrs.date || "";
    return { urlKey, sourceUrl, firstReadDate };
  }

  return {
    urlKey: payload,
    sourceUrl: sanitizeHttpUrl(payload),
    firstReadDate: "",
  };
}

function extractBodySourceUrl(body: string): string {
  const match = body.match(SOURCE_LINE_RE);
  if (!match) return "";
  const raw = match[1].trim();
  const mdLinkMatch = raw.match(/\[[^\]]*\]\(([^)]+)\)/);
  if (mdLinkMatch) {
    return sanitizeHttpUrl(mdLinkMatch[1]);
  }
  const angleMatch = raw.match(/<([^>]+)>/);
  if (angleMatch) {
    return sanitizeHttpUrl(angleMatch[1]);
  }
  return sanitizeHttpUrl(raw.split(/\s+/)[0]);
}

function extractH1Title(body: string): string {
  const lines = body.split("\n");
  for (const line of lines) {
    const match = line.match(/^#\s+(.+)$/);
    if (match) {
      return match[1].replace(/\\([[\]])/g, "$1").trim();
    }
  }
  return "";
}

function basenameWithoutExt(path: string): string {
  const normalized = path.replace(/\\/g, "/");
  const last = normalized.split("/").pop() ?? "";
  return last.replace(/\.md$/i, "").trim();
}

function stripExportFooter(lines: string[]): string[] {
  const copy = [...lines];
  while (copy.length > 0 && !copy[copy.length - 1].trim()) {
    copy.pop();
  }
  if (copy.length > 0 && ATTRIBUTION_LINE_RE.test(copy[copy.length - 1].trim())) {
    copy.pop();
    while (copy.length > 0 && !copy[copy.length - 1].trim()) {
      copy.pop();
    }
    if (copy.length > 0 && copy[copy.length - 1].trim() === "---") {
      copy.pop();
    }
  }
  return copy;
}

function splitIntoRawBlocks(sectionLines: string[]): RawBlock[] {
  const cleaned = stripExportFooter(sectionLines).filter(
    (line) => !CATEGORY_MARKER_RE.test(line.trim()),
  );

  const hasStructuredBullets = cleaned.some(
    (line) => EVENT_MARKER_RE.test(line.trim()) || /^[-*]\s+/.test(line),
  );

  if (hasStructuredBullets) {
    const blocks: RawBlock[] = [];
    let current: RawBlock | null = null;
    let pendingEventId = "";

    const flush = (): void => {
      if (current && current.lines.some((l) => l.trim().length > 0)) {
        blocks.push(current);
      }
      current = null;
    };

    for (const line of cleaned) {
      const trimmed = line.trim();
      const evMatch = trimmed.match(EVENT_MARKER_RE);
      if (
        evMatch &&
        !ARTICLE_MARKER_RE.test(trimmed) &&
        !CATEGORY_MARKER_RE.test(trimmed) &&
        !SOURCE_MARKER_RE.test(trimmed) &&
        !INDEX_MARKER_RE.test(trimmed)
      ) {
        flush();
        pendingEventId = evMatch[1];
        continue;
      }

      const bulletMatch = line.match(/^[-*]\s+(.*)$/);
      if (bulletMatch) {
        flush();
        current = {
          eventId: pendingEventId,
          lines: [bulletMatch[1]],
        };
        pendingEventId = "";
        continue;
      }

      if (current) {
        if (!trimmed) {
          current.lines.push("");
        } else if (line.startsWith("  ")) {
          current.lines.push(line.slice(2));
        } else if (line.startsWith("\t")) {
          current.lines.push(line.slice(1));
        } else {
          current.lines.push(line);
        }
      } else if (trimmed) {
        current = {
          eventId: pendingEventId,
          lines: [line],
        };
        pendingEventId = "";
      }
    }

    flush();
    return blocks;
  }

  // Fallback for plain Markdown sections without list bullets (e.g., `> Quote\n\nNote`).
  const blocks: RawBlock[] = [];
  let currentLines: string[] = [];
  let seenNonQuote = false;

  const flushPlain = (): void => {
    if (currentLines.some((l) => l.trim().length > 0)) {
      blocks.push({ eventId: "", lines: currentLines });
    }
    currentLines = [];
    seenNonQuote = false;
  };

  for (const line of cleaned) {
    const trimmed = line.trim();
    const isQuoteLine = /^>\s?/.test(trimmed);
    if (isQuoteLine && seenNonQuote) {
      flushPlain();
    }
    if (trimmed && !isQuoteLine) {
      seenNonQuote = true;
    }
    if (!trimmed && currentLines.length === 0) continue;
    currentLines.push(line);
  }
  flushPlain();

  return blocks;
}

function joinCleanLines(lines: string[]): string {
  return lines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractQuoteAndRest(lines: string[]): { quote: string; rest: string[] } {
  const quoteLines: string[] = [];
  const rest: string[] = [];
  for (const line of lines) {
    const match = line.match(/^\s*>\s?(.*)$/);
    if (match) {
      quoteLines.push(match[1].trim());
    } else {
      rest.push(line);
    }
  }
  return {
    quote: quoteLines.filter(Boolean).join(" ").replace(/\s+/g, " ").trim(),
    rest,
  };
}

function stripCommentPrefix(text: string): { stripped: string; hadEmoji: boolean } {
  const trimmed = text.trim();
  if (trimmed.startsWith("💬")) {
    return { stripped: trimmed.slice("💬".length).trim(), hadEmoji: true };
  }
  return { stripped: trimmed, hadEmoji: false };
}

function parseTimestamp(raw: string | undefined): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  if (/^\d{10,13}$/.test(trimmed)) {
    const num = Number(trimmed);
    return trimmed.length === 10 ? num * 1000 : num;
  }
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Parses a ContextFlow-synced or exported Markdown note into a structured article.
 * Returns `null` if the note is not a ContextFlow reading article (including daily index files).
 */
export function parseContextFlowMarkdown(
  content: string,
  options: ParseArticleOptions = {},
): ParsedArticle | null {
  if (typeof content !== "string" || !content.trim()) {
    return null;
  }

  const normalized = content.replace(/\r\n?/g, "\n");
  const { fields, tags, body } = parseFrontmatter(normalized);
  const marker = parseArticleMarker(body);
  const hasSourceMarker = SOURCE_MARKER_RE.test(body);
  const hasCategoryMarker = /^<!--\s*cf:cat\s+[a-z]+\s*-->$/im.test(body);
  const hasAttribution = ATTRIBUTION_LINE_RE.test(body);
  const hasContextFlowTag = tags.includes("contextflow");

  const fmSource = sanitizeHttpUrl(fields.source || fields.url || "");
  const bodySource = extractBodySourceUrl(body);
  const sourceUrl = fmSource || bodySource || marker?.sourceUrl || "";

  // Scan level-2 sections.
  interface RawSection {
    heading: string;
    sectionType: SectionType | null;
    isPrimaryHeading: boolean;
    lines: string[];
  }

  const bodyLines = body.split("\n");
  const sections: RawSection[] = [];
  let activeSection: RawSection | null = null;

  for (const line of bodyLines) {
    const h2Match = line.match(/^##\s+(.+)$/);
    if (h2Match) {
      if (activeSection) sections.push(activeSection);
      const heading = h2Match[1].trim();
      const key = heading.toLowerCase();
      const primaryType = PRIMARY_HEADING_MAP[key] ?? null;
      const secondaryType = SECONDARY_HEADING_MAP[key] ?? null;
      activeSection = {
        heading,
        sectionType: primaryType ?? secondaryType,
        isPrimaryHeading: primaryType !== null,
        lines: [],
      };
      continue;
    }
    if (activeSection) {
      activeSection.lines.push(line);
    }
  }
  if (activeSection) sections.push(activeSection);

  // Allow `<!-- cf:cat <key> -->` inside a section to override the heading classification.
  for (const section of sections) {
    for (const line of section.lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const catMatch = trimmed.match(CATEGORY_MARKER_RE);
      if (catMatch) {
        const mapped = CAT_KEY_MAP[catMatch[1].toLowerCase()];
        if (mapped) {
          section.sectionType = mapped;
          section.isPrimaryHeading = true;
        }
      }
      break;
    }
  }

  const hasPrimaryHeading = sections.some((s) => s.isPrimaryHeading);
  const hasAnyKnownHeading = sections.some((s) => s.sectionType !== null);

  // Exclude daily index notes (`<!-- cf:idx ... -->` with no article marker or sections).
  if (INDEX_MARKER_RE.test(body) && !marker && !hasCategoryMarker && !hasPrimaryHeading) {
    return null;
  }

  const isContextFlowDoc = Boolean(
    marker ||
      hasCategoryMarker ||
      (hasSourceMarker && hasAnyKnownHeading) ||
      (sourceUrl && hasPrimaryHeading) ||
      (sourceUrl && hasAnyKnownHeading && (hasContextFlowTag || hasAttribution)),
  );

  if (!isContextFlowDoc) {
    return null;
  }

  const items: ParsedCaptureItem[] = [];
  let autoIndex = 0;
  const nextId = (eventId: string, kind: CaptureKind): string => {
    autoIndex++;
    return eventId || `${kind}-${autoIndex}`;
  };

  for (const section of sections) {
    if (!section.sectionType) continue;
    const rawBlocks = splitIntoRawBlocks(section.lines);

    if (section.sectionType === "highlights" || section.sectionType === "annotations") {
      let lastQuoteItem: ParsedCaptureItem | null = null;

      for (const block of rawBlocks) {
        const joinedFirst = block.lines.find((l) => l.trim().length > 0)?.trim() ?? "";
        if (!joinedFirst || STATUS_PLACEHOLDER_RE.test(joinedFirst)) continue;

        const { quote, rest } = extractQuoteAndRest(block.lines);
        const rawRestText = joinCleanLines(rest);
        const { stripped: noteText, hadEmoji } = stripCommentPrefix(rawRestText);

        if (quote && noteText) {
          const item: ParsedCaptureItem = {
            id: nextId(block.eventId, "annotation"),
            kind: "annotation",
            quote,
            note: noteText,
            question: "",
            answer: "",
            textFragmentUrl: buildTextFragmentUrl(sourceUrl, quote),
          };
          items.push(item);
          lastQuoteItem = item;
        } else if (quote) {
          const item: ParsedCaptureItem = {
            id: nextId(block.eventId, "highlight"),
            kind: "highlight",
            quote,
            note: "",
            question: "",
            answer: "",
            textFragmentUrl: buildTextFragmentUrl(sourceUrl, quote),
          };
          items.push(item);
          lastQuoteItem = item;
        } else if (noteText) {
          // Pair ContextFlow's adjacent `- 💬 comment` block with the highlight right above it.
          if (lastQuoteItem && lastQuoteItem.kind === "highlight" && !lastQuoteItem.note) {
            lastQuoteItem.kind = "annotation";
            lastQuoteItem.note = noteText;
          } else if (hadEmoji && lastQuoteItem && lastQuoteItem.quote) {
            items.push({
              id: nextId(block.eventId, "annotation"),
              kind: "annotation",
              quote: lastQuoteItem.quote,
              note: noteText,
              question: "",
              answer: "",
              textFragmentUrl: lastQuoteItem.textFragmentUrl,
            });
          } else {
            const kind: CaptureKind =
              section.sectionType === "highlights" && !hadEmoji ? "highlight" : "annotation";
            items.push({
              id: nextId(block.eventId, kind),
              kind,
              quote: kind === "highlight" ? noteText : "",
              note: kind === "annotation" ? noteText : "",
              question: "",
              answer: "",
              textFragmentUrl:
                kind === "highlight"
                  ? buildTextFragmentUrl(sourceUrl, noteText)
                  : sanitizeHttpUrl(sourceUrl),
            });
            lastQuoteItem = null;
          }
        }
      }
      continue;
    }

    if (section.sectionType === "explanations") {
      for (const block of rawBlocks) {
        const firstNonEmpty = block.lines.find((l) => l.trim().length > 0)?.trim() ?? "";
        if (!firstNonEmpty || STATUS_PLACEHOLDER_RE.test(firstNonEmpty)) continue;

        let question = "";
        const quoteLines: string[] = [];
        const answerLines: string[] = [];
        const noteLines: string[] = [];
        let inSupplement = false;

        for (const line of block.lines) {
          const trimmed = line.trim();
          if (!question && trimmed) {
            const boldMatch = trimmed.match(QUESTION_BOLD_RE);
            if (boldMatch) {
              question = boldMatch[1].trim();
              continue;
            }
            const plainMatch = trimmed.match(QUESTION_PLAIN_RE);
            if (plainMatch) {
              question = plainMatch[1].trim();
              continue;
            }
          }

          if (SUPPLEMENT_HEADING_RE.test(trimmed)) {
            inSupplement = true;
            continue;
          }

          if (
            !inSupplement &&
            /^\s*>\s?/.test(line) &&
            !answerLines.some((l) => l.trim().length > 0)
          ) {
            quoteLines.push(line.replace(/^\s*>\s?/, "").trim());
            continue;
          }

          if (inSupplement) {
            noteLines.push(line);
          } else {
            answerLines.push(line);
          }
        }

        const quote = quoteLines.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
        const answer = joinCleanLines(answerLines);
        const note = joinCleanLines(noteLines);

        if (!question && !quote && !answer && !note) continue;

        items.push({
          id: nextId(block.eventId, "explanation"),
          kind: "explanation",
          quote,
          note,
          question,
          answer,
          textFragmentUrl: buildTextFragmentUrl(sourceUrl, quote),
        });
      }
      continue;
    }

    if (section.sectionType === "translations") {
      for (const block of rawBlocks) {
        const firstNonEmpty = block.lines.find((l) => l.trim().length > 0)?.trim() ?? "";
        if (!firstNonEmpty || STATUS_PLACEHOLDER_RE.test(firstNonEmpty)) continue;

        const { quote, rest } = extractQuoteAndRest(block.lines);
        const answer = joinCleanLines(rest);
        if (!quote && !answer) continue;

        items.push({
          id: nextId(block.eventId, "translation"),
          kind: "translation",
          quote,
          note: "",
          question: "",
          answer,
          textFragmentUrl: buildTextFragmentUrl(sourceUrl, quote),
        });
      }
      continue;
    }

    if (section.sectionType === "summaries") {
      for (const block of rawBlocks) {
        const firstNonEmpty = block.lines.find((l) => l.trim().length > 0)?.trim() ?? "";
        if (!firstNonEmpty || STATUS_PLACEHOLDER_RE.test(firstNonEmpty)) continue;

        const { quote, rest } = extractQuoteAndRest(block.lines);
        const answer = joinCleanLines(rest);
        if (!quote && !answer) continue;

        items.push({
          id: nextId(block.eventId, "summary"),
          kind: "summary",
          quote,
          note: "",
          question: "",
          answer,
          textFragmentUrl: buildTextFragmentUrl(sourceUrl, quote),
        });
      }
      continue;
    }

    if (section.sectionType === "notes") {
      for (const block of rawBlocks) {
        const firstNonEmpty = block.lines.find((l) => l.trim().length > 0)?.trim() ?? "";
        if (!firstNonEmpty || STATUS_PLACEHOLDER_RE.test(firstNonEmpty)) continue;

        const text = joinCleanLines(block.lines);
        if (!text) continue;

        items.push({
          id: nextId(block.eventId, "note"),
          kind: "note",
          quote: "",
          note: text,
          question: "",
          answer: "",
          textFragmentUrl: sanitizeHttpUrl(sourceUrl),
        });
      }
    }
  }

  const path = options.path ?? "";
  const urlKey = marker?.urlKey || sourceUrl || path;
  const title =
    extractH1Title(body) ||
    fields.title ||
    basenameWithoutExt(path) ||
    urlKey ||
    "Untitled";
  const firstReadDate =
    fields.first_read ||
    fields.firstread ||
    fields.first_read_date ||
    fields.date ||
    marker?.firstReadDate ||
    "";
  const updatedAt =
    typeof options.updatedAt === "number" && Number.isFinite(options.updatedAt)
      ? options.updatedAt
      : parseTimestamp(fields.updated_at || fields.updatedat || firstReadDate);

  return {
    path,
    title,
    sourceUrl,
    urlKey,
    firstReadDate,
    updatedAt,
    items,
  };
}

/**
 * Returns local calendar date formatted as YYYY-MM-DD.
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Deterministic 32-bit FNV-1a hash returning an unsigned 32-bit integer.
 */
function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function itemSignalWeight(item: ParsedCaptureItem): number {
  const hasNote = item.note.trim().length > 0;
  const hasQuote = item.quote.trim().length > 0;
  const hasAnswer = item.answer.trim().length > 0;

  if (hasNote && hasQuote) return 3.0;
  if (item.kind === "explanation" && hasNote) return 3.0;
  if (hasNote) return 2.3;
  if (item.kind === "explanation" && hasAnswer) return 2.2;
  if (item.kind === "highlight" && hasQuote) return 1.1;
  if (item.kind === "summary" && hasAnswer) return 1.0;
  if (item.kind === "translation" && (hasQuote || hasAnswer)) return 0.9;
  return 0.7;
}

/**
 * Deterministically picks up to `count` high-signal reading flashbacks for a given calendar day.
 * Stable throughout the same `dateKey`, rotates cleanly across days, prioritizes items with
 * user margin notes or AI explanations, and prefers variety across distinct articles.
 */
export function pickDailyFlashbacks(
  articles: readonly ParsedArticle[],
  options: PickFlashbacksOptions = {},
): FlashbackItem[] {
  const rawCount = options.count ?? 3;
  const count = Math.max(0, Math.min(20, Math.floor(rawCount)));
  if (count === 0 || articles.length === 0) {
    return [];
  }

  const dateKey = (options.dateKey ?? getLocalDateKey()).trim() || getLocalDateKey();

  interface RankedCandidate {
    flashback: FlashbackItem;
    stableKey: string;
    tieHash: number;
  }

  const candidates: RankedCandidate[] = [];

  for (const article of articles) {
    for (const item of article.items) {
      const hasBody =
        item.quote.trim().length > 0 ||
        item.note.trim().length > 0 ||
        item.answer.trim().length > 0;
      if (!hasBody) continue;

      const stableKey = `${article.path || article.urlKey}::${item.id}::${item.quote.slice(0, 64)}::${item.note.slice(0, 64)}`;
      const dailyHash = fnv1a32(`${dateKey}::${stableKey}`);
      const unitJitter = (dailyHash % 100000) / 100000;
      const weight = itemSignalWeight(item);
      // Priority weight dominates tier ordering while daily jitter rotates selections each day.
      const score = weight + unitJitter * 0.95;

      candidates.push({
        flashback: {
          articlePath: article.path,
          articleTitle: article.title,
          sourceUrl: article.sourceUrl,
          firstReadDate: article.firstReadDate,
          item,
          score,
        },
        stableKey,
        tieHash: dailyHash,
      });
    }
  }

  candidates.sort((a, b) => {
    if (b.flashback.score !== a.flashback.score) {
      return b.flashback.score - a.flashback.score;
    }
    if (a.tieHash !== b.tieHash) {
      return a.tieHash - b.tieHash;
    }
    return a.stableKey.localeCompare(b.stableKey);
  });

  // First pass: pick at most one flashback per article for broad reading variety.
  const picked: FlashbackItem[] = [];
  const usedIndices = new Set<number>();
  const seenArticles = new Set<string>();

  for (let i = 0; i < candidates.length && picked.length < count; i++) {
    const candidate = candidates[i];
    const artKey = candidate.flashback.articlePath || candidate.flashback.articleTitle;
    if (seenArticles.has(artKey)) continue;
    seenArticles.add(artKey);
    usedIndices.add(i);
    picked.push(candidate.flashback);
  }

  // Second pass: fill remaining slots if fewer distinct articles than requested count.
  for (let i = 0; i < candidates.length && picked.length < count; i++) {
    if (usedIndices.has(i)) continue;
    picked.push(candidates[i].flashback);
  }

  return picked;
}

/**
 * Formats a flashback item as clean Obsidian Markdown suitable for inserting into a daily note.
 */
export function formatFlashbackMarkdown(flashback: FlashbackItem): string {
  const lines: string[] = [];
  const noteName = basenameWithoutExt(flashback.articlePath) || flashback.articleTitle;
  const headingLink = noteName ? `[[${noteName}|${flashback.articleTitle}]]` : flashback.articleTitle;

  lines.push(`> [!quote] Reading flashback — ${headingLink}`);

  if (flashback.item.question) {
    lines.push(`> **${flashback.item.question}**`);
  }

  if (flashback.item.quote) {
    for (const qLine of flashback.item.quote.split("\n")) {
      lines.push(`> ${qLine}`);
    }
  }

  if (flashback.item.note) {
    lines.push(">");
    for (const nLine of flashback.item.note.split("\n")) {
      lines.push(`> ${nLine}`);
    }
  } else if (flashback.item.answer) {
    const snippet = truncateForInsert(flashback.item.answer, 320);
    lines.push(">");
    for (const aLine of snippet.split("\n")) {
      lines.push(`> ${aLine}`);
    }
  }

  const jumpUrl = sanitizeHttpUrl(flashback.item.textFragmentUrl || flashback.sourceUrl);
  if (jumpUrl) {
    lines.push(">");
    lines.push(`> [Jump to web passage](${jumpUrl})`);
  }

  return lines.join("\n") + "\n";
}

function truncateForInsert(text: string, maxChars: number): string {
  const cleaned = text.trim();
  const chars = Array.from(cleaned);
  if (chars.length <= maxChars) return cleaned;
  return `${chars.slice(0, maxChars).join("").trimEnd()}…`;
}
