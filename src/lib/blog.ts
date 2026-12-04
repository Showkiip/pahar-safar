import type { PostTopic } from "@prisma/client";

export const BLOG_LIMITS = {
  titleMin: 10,
  titleMax: 110, // Google's limit for an article headline
  slugMax: 90,
  excerptMin: 50,
  excerptMax: 300,
  bodyMin: 300,
  bodyMax: 40_000,
  metaTitleMax: 70,
  metaTitleSoft: 60,
  metaDescriptionMax: 170,
  metaDescriptionSoft: 160,
  altMax: 125,
  authorMin: 2,
  authorMax: 60,
};

export const TOPIC_SLUGS: Record<PostTopic, string> = {
  DESTINATIONS: "destinations",
  PLANNING: "trip-planning",
  ROADS: "roads-and-routes",
  CULTURE: "food-and-culture",
};

export const POST_TOPICS = Object.keys(TOPIC_SLUGS) as PostTopic[];

export function topicFromSlug(slug: string): PostTopic | null {
  return POST_TOPICS.find((topic) => TOPIC_SLUGS[topic] === slug) ?? null;
}

export function slugify(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, BLOG_LIMITS.slugMax)
    .replace(/-+$/, "");
}

export type Inline =
  | { kind: "text" | "bold" | "italic"; text: string }
  | { kind: "link"; text: string; href: string; external: boolean };

export type Block =
  | { type: "heading"; level: 2 | 3; text: string; id: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "quote"; text: string };

// Only site-relative and web links are allowed. "//host" and "/\host" are rejected
// because browsers treat them as links to another site.
export function safeHref(href: string): { href: string; external: boolean } | null {
  if (/^\/(?![/\\])/.test(href)) return { href, external: false };
  try {
    const url = new URL(href);
    return url.protocol === "https:" || url.protocol === "http:" ? { href: url.toString(), external: true } : null;
  } catch {
    return null;
  }
}

export function parseInline(text: string): Inline[] {
  const parts: Inline[] = [];
  for (const part of text.split(/(\[[^\]]+\]\([^)\s]+\)|\*\*[^*]+\*\*|\*[^*]+\*)/g)) {
    if (!part) continue;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (link) {
      const safe = safeHref(link[2]);
      parts.push(safe ? { kind: "link", text: link[1], ...safe } : { kind: "text", text: link[1] });
    } else if (/^\*\*[^*]+\*\*$/.test(part)) {
      parts.push({ kind: "bold", text: part.slice(2, -2) });
    } else if (/^\*[^*]+\*$/.test(part)) {
      parts.push({ kind: "italic", text: part.slice(1, -1) });
    } else {
      parts.push({ kind: "text", text: part });
    }
  }
  return parts;
}

const HEADING = /^(#{1,3})\s+(.+)$/;
const BULLET = /^\s*-\s+/;
const NUMBER = /^\s*\d+\.\s+/;
const QUOTE = /^>\s?/;

// The page title is the only h1, so "# " in an article becomes an h2.
export function parseArticle(body: string): Block[] {
  const blocks: Block[] = [];
  const usedIds = new Map<string, number>();
  const lines = body.replace(/\r\n/g, "\n").split("\n");

  const isBreak = (line: string) => !line.trim() || HEADING.test(line) || BULLET.test(line) || NUMBER.test(line) || QUOTE.test(line);

  for (let i = 0; i < lines.length; ) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      const text = heading[2].trim();
      const base = slugify(plainInline(text)) || "section";
      const seen = usedIds.get(base) ?? 0;
      usedIds.set(base, seen + 1);
      blocks.push({ type: "heading", level: heading[1].length === 3 ? 3 : 2, text, id: seen ? `${base}-${seen + 1}` : base });
      i++;
      continue;
    }

    const listPattern = BULLET.test(line) ? BULLET : NUMBER.test(line) ? NUMBER : null;
    if (listPattern) {
      const items: string[] = [];
      while (i < lines.length && listPattern.test(lines[i])) items.push(lines[i++].replace(listPattern, ""));
      blocks.push({ type: "list", ordered: listPattern === NUMBER, items });
      continue;
    }

    if (QUOTE.test(line)) {
      const quoted: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i])) quoted.push(lines[i++].replace(QUOTE, ""));
      blocks.push({ type: "quote", text: quoted.join(" ") });
      continue;
    }

    const paragraph: string[] = [];
    while (i < lines.length && !isBreak(lines[i])) paragraph.push(lines[i++].trim());
    blocks.push({ type: "paragraph", text: paragraph.join(" ") });
  }
  return blocks;
}

export function plainInline(text: string) {
  return parseInline(text)
    .map((part) => part.text)
    .join("");
}

export function wordCount(body: string) {
  const text = parseArticle(body)
    .flatMap((b) => (b.type === "list" ? b.items : [b.text]))
    .map(plainInline)
    .join(" ");
  return text.split(/\s+/).filter(Boolean).length;
}

export function readingMinutes(body: string) {
  return Math.max(1, Math.ceil(wordCount(body) / 200));
}
