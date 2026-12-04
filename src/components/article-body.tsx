import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { parseInline, plainInline, type Block } from "@/lib/blog";
import { t } from "@/lib/strings";

const linkClass = "font-medium text-accent underline underline-offset-2";

// Builds React elements and never injects HTML, so article text cannot add markup.
function inline(text: string): ReactNode[] {
  return parseInline(text).map((part, i) => {
    switch (part.kind) {
      case "bold":
        return <strong key={i}>{part.text}</strong>;
      case "italic":
        return <em key={i}>{part.text}</em>;
      case "link":
        return part.external ? (
          <a key={i} href={part.href} target="_blank" rel="noopener" className={linkClass}>
            {part.text}
          </a>
        ) : (
          <Link key={i} href={part.href} className={linkClass}>
            {part.text}
          </Link>
        );
      default:
        return <Fragment key={i}>{part.text}</Fragment>;
    }
  });
}

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case "heading":
      return block.level === 2 ? (
        <h2 id={block.id} className="mt-9 scroll-mt-4 text-xl font-bold">
          {inline(block.text)}
        </h2>
      ) : (
        <h3 id={block.id} className="mt-6 scroll-mt-4 text-lg font-semibold">
          {inline(block.text)}
        </h3>
      );
    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return (
        <List className={`${block.ordered ? "list-decimal" : "list-disc"} mt-4 space-y-2 pl-6`}>
          {block.items.map((item, i) => (
            <li key={i}>{inline(item)}</li>
          ))}
        </List>
      );
    }
    case "quote":
      return <blockquote className="mt-4 border-l-4 border-accent pl-4 italic">{inline(block.text)}</blockquote>;
    default:
      return <p className="mt-4">{inline(block.text)}</p>;
  }
}

export function ArticleBody({ blocks }: { blocks: Block[] }) {
  return (
    <div className="text-base leading-7">
      {blocks.map((block, i) => (
        <BlockView key={i} block={block} />
      ))}
    </div>
  );
}

export function TableOfContents({ blocks }: { blocks: Block[] }) {
  const headings = blocks.flatMap((b) => (b.type === "heading" && b.level === 2 ? [b] : []));
  if (headings.length < 3) return null;
  return (
    <nav aria-labelledby="contents" className="mt-6 rounded-lg border border-line p-4">
      <h2 id="contents" className="text-sm font-semibold">
        {t.blog.contents}
      </h2>
      <ul className="mt-2 space-y-1.5 text-sm">
        {headings.map((h) => (
          <li key={h.id}>
            <a href={`#${h.id}`} className="text-accent hover:underline">
              {plainInline(h.text)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
