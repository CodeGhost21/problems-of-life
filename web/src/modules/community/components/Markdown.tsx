import type { ReactNode } from "react";
import { parseMarkdown, type Block, type Inline } from "../lib/markdown";

// User text, rendered from parsed data into elements: never innerHTML. Links point away from the site
// and are not endorsed by it (nofollow ugc).
const userLink = { target: "_blank", rel: "nofollow ugc noopener noreferrer" } as const;

function inline(nodes: Inline[]): ReactNode[] {
  return nodes.map((node, i) => {
    switch (node.type) {
      case "text":
        return node.text;
      case "code":
        return <code key={i} className="rounded-sm bg-band px-1 font-mono text-[0.9em]">{node.text}</code>;
      case "strong":
        return <strong key={i}>{inline(node.content)}</strong>;
      case "em":
        return <em key={i}>{inline(node.content)}</em>;
      case "link":
        return <a key={i} {...userLink} href={node.href} className="underline underline-offset-4 hover:text-litmus">{inline(node.content)}</a>;
    }
  });
}

const headings = { 1: "h2", 2: "h3", 3: "h4" } as const;
const headingSize = { 1: "text-xl", 2: "text-lg", 3: "text-base" } as const;

function block(node: Block, key: number): ReactNode {
  switch (node.type) {
    case "heading": {
      const Tag = headings[node.level];
      return <Tag key={key} className={`font-display font-bold ${headingSize[node.level]}`}>{inline(node.content)}</Tag>;
    }
    case "paragraph":
      return <p key={key}>{inline(node.content)}</p>;
    case "quote":
      return <blockquote key={key} className="border-s-4 border-line ps-4 text-muted-foreground">{inline(node.content)}</blockquote>;
    case "list": {
      const List = node.ordered ? "ol" : "ul";
      return (
        <List key={key} className={`space-y-1 ps-5 ${node.ordered ? "list-decimal" : "list-disc"}`}>
          {node.items.map((item, i) => <li key={i}>{inline(item)}</li>)}
        </List>
      );
    }
    case "code":
      return <pre key={key} className="overflow-x-auto rounded-md border border-line bg-band p-4 font-mono text-sm">{node.text}</pre>;
  }
}

/** A submitted problem's body. Headings start at h2, under the page's own h1. */
export function Markdown({ source }: { source: string }) {
  return <div className="max-w-prose space-y-4">{parseMarkdown(source).map(block)}</div>;
}
