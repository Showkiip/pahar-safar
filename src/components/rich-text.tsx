import { Fragment, type ReactNode } from "react";

// Renders the small formatting set from the description toolbar. It builds React
// elements and never injects HTML, so vendor text cannot add markup.
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (/^\*[^*]+\*$/.test(part)) return <em key={i}>{part.slice(1, -1)}</em>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

const BULLET = /^\s*-\s+/;
const NUMBER = /^\s*\d+\.\s+/;

export function RichText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; ) {
    const pattern = BULLET.test(lines[i]) ? BULLET : NUMBER.test(lines[i]) ? NUMBER : null;
    if (pattern) {
      const items: string[] = [];
      while (i < lines.length && pattern.test(lines[i])) items.push(lines[i++].replace(pattern, ""));
      const List = pattern === BULLET ? "ul" : "ol";
      blocks.push(
        <List key={i} className={`${pattern === BULLET ? "list-disc" : "list-decimal"} my-2 space-y-1 pl-5`}>
          {items.map((item, n) => (
            <li key={n}>{inline(item)}</li>
          ))}
        </List>,
      );
      continue;
    }
    if (lines[i].trim()) blocks.push(<p key={i}>{inline(lines[i])}</p>);
    else blocks.push(<div key={i} className="h-3" />);
    i++;
  }
  return <div className="text-sm leading-6">{blocks}</div>;
}

export function plainText(text: string) {
  return text.replace(/\*+/g, "").replace(/^\s*(-|\d+\.)\s+/gm, "").replace(/\s+/g, " ").trim();
}
