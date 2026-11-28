import type { BlogTocItem } from "../types/blog";

export type InlineSegment =
  | { type: "text"; text: string }
  | { type: "strong"; text: string }
  | { type: "em"; text: string }
  | { type: "code"; text: string }
  | { type: "link"; text: string; href: string };

export type MarkdownBlock =
  | { type: "heading"; level: 2 | 3 | 4; id: string; text: string }
  | { type: "paragraph"; segments: InlineSegment[] }
  | { type: "list"; ordered: boolean; items: InlineSegment[][] }
  | { type: "blockquote"; lines: InlineSegment[][] }
  | { type: "table"; headers: InlineSegment[][]; rows: InlineSegment[][][] }
  | { type: "image"; src: string; alt: string; caption?: string }
  | { type: "video"; embedUrl: string; title: string }
  | { type: "hr" };

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function estimateReadingTime(markdown: string): number {
  const words = markdown
    .replace(/[#>*`|_\-\[\]()]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

export function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  if (trimmed.startsWith("#")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function parseAllowlistedVideoUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtube.com" || host === "m.youtube.com") {
      if (u.pathname === "/watch") {
        const vid = u.searchParams.get("v");
        if (vid && /^[a-zA-Z0-9_-]{6,20}$/.test(vid)) {
          return `https://www.youtube-nocookie.com/embed/${vid}`;
        }
      }
      const embedMatch = u.pathname.match(/^\/(?:embed|shorts)\/([a-zA-Z0-9_-]{6,20})/);
      if (embedMatch) {
        return `https://www.youtube-nocookie.com/embed/${embedMatch[1]}`;
      }
    }

    if (host === "youtu.be") {
      const vid = u.pathname.replace(/^\//, "");
      if (/^[a-zA-Z0-9_-]{6,20}$/.test(vid)) {
        return `https://www.youtube-nocookie.com/embed/${vid}`;
      }
    }

    if (host === "youtube-nocookie.com") {
      const embedMatch = u.pathname.match(/^\/embed\/([a-zA-Z0-9_-]{6,20})/);
      if (embedMatch) {
        return `https://www.youtube-nocookie.com/embed/${embedMatch[1]}`;
      }
    }

    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const match = u.pathname.match(/(?:\/video)?\/([0-9]{5,15})/);
      if (match) {
        return `https://player.vimeo.com/video/${match[1]}`;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function parseInlineSegments(input: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const tokenRegex = /(\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: "text", text: input.slice(lastIndex, match.index) });
    }
    if (match[2] !== undefined && match[3] !== undefined) {
      const href = match[3].trim();
      if (isSafeUrl(href)) {
        segments.push({ type: "link", text: match[2], href });
      } else {
        segments.push({ type: "text", text: match[2] });
      }
    } else if (match[4] !== undefined) {
      segments.push({ type: "strong", text: match[4] });
    } else if (match[5] !== undefined) {
      segments.push({ type: "em", text: match[5] });
    } else if (match[6] !== undefined) {
      segments.push({ type: "code", text: match[6] });
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({ type: "text", text: input.slice(lastIndex) });
  }
  return segments;
}

const isTableRow = (line: string) => /^\s*\|.+\|\s*$/.test(line);
const isTableSeparator = (line: string) =>
  /^\s*\|(?:\s*:?-{3,}:?\s*\|)+\s*$/.test(line);

const splitTableCells = (line: string): InlineSegment[][] =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => parseInlineSegments(cell.trim()));

export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const lines = (markdown || "").replace(/\r\n/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  const usedHeadingIds = new Map<string, number>();

  const uniqueHeadingId = (text: string) => {
    const base = slugifyHeading(text) || "section";
    const count = usedHeadingIds.get(base) || 0;
    usedHeadingIds.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      i++;
      continue;
    }

    if (/^([-*_])\1{2,}$/.test(line)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    // Headings (treat single # as h2 inside article body since page H1 is article title)
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const rawLevel = headingMatch[1].length;
      const level: 2 | 3 | 4 = rawLevel <= 2 ? 2 : rawLevel === 3 ? 3 : 4;
      const text = headingMatch[2].replace(/\s+#*$/, "").trim();
      blocks.push({ type: "heading", level, id: uniqueHeadingId(text), text });
      i++;
      continue;
    }

    // Video syntax: @[video](https://...) or @[youtube](https://...)
    const videoSyntaxMatch = line.match(/^@\[(?:video|youtube|vimeo)\]\(([^)]+)\)(?:\s+"([^"]+)")?$/i);
    if (videoSyntaxMatch) {
      const embedUrl = parseAllowlistedVideoUrl(videoSyntaxMatch[1]);
      if (embedUrl) {
        blocks.push({
          type: "video",
          embedUrl,
          title: videoSyntaxMatch[2] || "Embedded Video",
        });
        i++;
        continue;
      }
    }

    // Standalone YouTube/Vimeo URL line
    if (/^https?:\/\/\S+$/.test(line)) {
      const embedUrl = parseAllowlistedVideoUrl(line);
      if (embedUrl) {
        blocks.push({ type: "video", embedUrl, title: "Embedded Video" });
        i++;
        continue;
      }
    }

    // Standalone image: ![alt](url "optional caption")
    const imgMatch = line.match(/^!\[([^\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)$/);
    if (imgMatch && isSafeUrl(imgMatch[2])) {
      blocks.push({
        type: "image",
        alt: imgMatch[1] || "Naani Projects article image",
        src: imgMatch[2],
        caption: imgMatch[3],
      });
      i++;
      continue;
    }

    // Markdown Table
    if (
      i + 1 < lines.length &&
      isTableRow(lines[i]) &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableCells(lines[i]);
      i += 2;
      const rows: InlineSegment[][][] = [];
      while (i < lines.length && isTableRow(lines[i])) {
        rows.push(splitTableCells(lines[i]));
        i++;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    // Blockquote
    if (line.startsWith(">")) {
      const quoteLines: InlineSegment[][] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        const cleaned = lines[i].trim().replace(/^>\s?/, "");
        if (cleaned) quoteLines.push(parseInlineSegments(cleaned));
        i++;
      }
      if (quoteLines.length > 0) {
        blocks.push({ type: "blockquote", lines: quoteLines });
      }
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(line)) {
      const items: InlineSegment[][] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(parseInlineSegments(lines[i].trim().replace(/^[-*+]\s+/, "")));
        i++;
      }
      blocks.push({ type: "list", ordered: false, items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line)) {
      const items: InlineSegment[][] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(parseInlineSegments(lines[i].trim().replace(/^\d+\.\s+/, "")));
        i++;
      }
      blocks.push({ type: "list", ordered: true, items });
      continue;
    }

    // Paragraph (collect consecutive plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^#{1,4}\s+/.test(lines[i].trim()) &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith(">") &&
      !/^!\[[^\]]*\]\(/.test(lines[i].trim()) &&
      !/^@\[(?:video|youtube|vimeo)\]\(/i.test(lines[i].trim()) &&
      !/^([-*_])\1{2,}$/.test(lines[i].trim()) &&
      !(i + 1 < lines.length && isTableRow(lines[i]) && isTableSeparator(lines[i + 1]))
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({
        type: "paragraph",
        segments: parseInlineSegments(paraLines.join(" ")),
      });
    } else {
      i++;
    }
  }

  return blocks;
}

export function extractTocFromMarkdown(markdown: string): BlogTocItem[] {
  const blocks = parseMarkdownBlocks(markdown);
  const toc: BlogTocItem[] = [];
  for (const b of blocks) {
    if (b.type === "heading" && (b.level === 2 || b.level === 3)) {
      toc.push({ id: b.id, text: b.text, level: b.level });
    }
  }
  return toc;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderSegmentsToHtml(segments: InlineSegment[]): string {
  return segments
    .map((seg) => {
      switch (seg.type) {
        case "text":
          return escapeHtml(seg.text);
        case "strong":
          return `<strong>${escapeHtml(seg.text)}</strong>`;
        case "em":
          return `<em>${escapeHtml(seg.text)}</em>`;
        case "code":
          return `<code>${escapeHtml(seg.text)}</code>`;
        case "link":
          return `<a href="${escapeHtml(seg.href)}">${escapeHtml(seg.text)}</a>`;
      }
    })
    .join("");
}

/**
 * Pure TypeScript Markdown-to-HTML renderer used strictly by build-time
 * prerendering (vite-plugin-og-prerender.ts) so crawlers receive complete,
 * semantic HTML matching the React BlogContentRenderer output.
 */
export function renderMarkdownToStaticHtml(markdown: string): string {
  const blocks = parseMarkdownBlocks(markdown);
  return blocks
    .map((b) => {
      switch (b.type) {
        case "hr":
          return "<hr />";
        case "heading":
          return `<h${b.level} id="${escapeHtml(b.id)}">${escapeHtml(b.text)}</h${b.level}>`;
        case "paragraph":
          return `<p>${renderSegmentsToHtml(b.segments)}</p>`;
        case "list": {
          const tag = b.ordered ? "ol" : "ul";
          const items = b.items
            .map((it) => `<li>${renderSegmentsToHtml(it)}</li>`)
            .join("");
          return `<${tag}>${items}</${tag}>`;
        }
        case "blockquote":
          return `<blockquote>${b.lines.map((l) => `<p>${renderSegmentsToHtml(l)}</p>`).join("")}</blockquote>`;
        case "table": {
          const ths = b.headers
            .map((h) => `<th>${renderSegmentsToHtml(h)}</th>`)
            .join("");
          const trs = b.rows
            .map(
              (r) =>
                `<tr>${r.map((c) => `<td>${renderSegmentsToHtml(c)}</td>`).join("")}</tr>`
            )
            .join("");
          return `<table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
        }
        case "image":
          return `<figure><img src="${escapeHtml(b.src)}" alt="${escapeHtml(b.alt)}" loading="lazy" />${
            b.caption ? `<figcaption>${escapeHtml(b.caption)}</figcaption>` : ""
          }</figure>`;
        case "video":
          return `<div class="video-embed"><iframe src="${escapeHtml(b.embedUrl)}" title="${escapeHtml(b.title)}" loading="lazy" allowfullscreen></iframe></div>`;
      }
    })
    .join("\n");
}
