// The pure parts of CodeViewer: the folder tree built from file paths, the search across files, and
// the `#file=<path>&L=<line>` deep link. No React here, so each is tested on its own.

/** One file the viewer can show. Give its text, or a loader that fetches it when the file is opened. */
export interface CodeFile {
  /** Where the file sits, with `/` between folders: `lib/helpers.totum.py`. Unique in one viewer. */
  path: string;
  text?: string;
  loader?: () => Promise<string>;
  size?: number;
  sha256?: string;
  /** The entry file: starred in the tree and opened first. */
  main?: boolean;
  /** `python` colours it. Without it, a `.py` path is Python and anything else plain text. */
  language?: "python" | "text";
  /** Where the raw file is served, for "Open raw". */
  rawHref?: string;
}

export interface TreeNode {
  name: string;
  /** The full path: a folder's is its files' common prefix, without a trailing slash. */
  path: string;
  kind: "folder" | "file";
  children: TreeNode[];
  main: boolean;
}

/** The parts of a path, without empty ones: `a//b/` is `a/b`. */
export const segments = (path: string) => path.split("/").filter(Boolean);

/**
 * The folder tree of a list of files. Folders come before files at each level; within each, the
 * order is the order of the list, so the caller decides what comes first. A flat list is one level.
 */
export function buildTree(files: readonly Pick<CodeFile, "path" | "main">[]): TreeNode[] {
  const root: TreeNode = { name: "", path: "", kind: "folder", children: [], main: false };
  for (const file of files) {
    const parts = segments(file.path);
    let at = root;
    parts.forEach((name, i) => {
      const path = parts.slice(0, i + 1).join("/");
      const kind = i === parts.length - 1 ? "file" : "folder";
      let next = at.children.find((c) => c.name === name && c.kind === kind);
      if (!next) {
        next = { name, path, kind, children: [], main: kind === "file" && !!file.main };
        at.children.push(next);
      }
      at = next;
    });
  }
  const order = (nodes: TreeNode[]): TreeNode[] =>
    [...nodes.filter((n) => n.kind === "folder"), ...nodes.filter((n) => n.kind === "file")].map((n) => ({ ...n, children: order(n.children) }));
  return order(root.children);
}

/** A node in the order the tree shows it, with its depth (1 at the top) and its parent folder's path. */
export interface VisibleNode {
  node: TreeNode;
  level: number;
  parent: string | null;
}

/** The nodes a person can see: everything but what sits inside a collapsed folder. */
export function visibleNodes(tree: TreeNode[], collapsed: ReadonlySet<string>): VisibleNode[] {
  const out: VisibleNode[] = [];
  const walk = (nodes: TreeNode[], level: number, parent: string | null) => {
    for (const node of nodes) {
      out.push({ node, level, parent });
      if (node.kind === "folder" && !collapsed.has(node.path)) walk(node.children, level + 1, node.path);
    }
  };
  walk(tree, 1, null);
  return out;
}

/** The folders that hold a path, outermost first: `a/b/c.py` gives `a` and `a/b`. */
export function foldersOf(path: string): string[] {
  const parts = segments(path);
  return parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join("/"));
}

export const isPython = (file: Pick<CodeFile, "path" | "language">) => (file.language ? file.language === "python" : /\.py$/i.test(file.path));

/** One line that matches a search: where it is, its text, and where the match starts and ends. */
export interface SearchHit {
  path: string;
  /** One-based. */
  line: number;
  text: string;
  from: number;
  to: number;
}

/**
 * Every line, in every file given, that holds the query, ignoring case. One hit per line (its first
 * match), files in the order given, at most `limit` hits. An empty query finds nothing.
 */
export function searchFiles(texts: readonly { path: string; text: string }[], query: string, limit = 500): SearchHit[] {
  const needle = query.toLowerCase();
  if (!needle.trim()) return [];
  const hits: SearchHit[] = [];
  for (const { path, text } of texts) {
    const lines = text.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const from = lines[i].toLowerCase().indexOf(needle);
      if (from < 0) continue;
      hits.push({ path, line: i + 1, text: lines[i], from, to: from + needle.length });
      if (hits.length >= limit) return hits;
    }
  }
  return hits;
}

/** What a `#file=<path>&L=<line>` hash asks for. Null when it names no file. */
export function parseHash(hash: string): { path: string; line: number | null } | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const path = params.get("file");
  if (!path) return null;
  const line = Number.parseInt(params.get("L") ?? "", 10);
  return { path, line: Number.isFinite(line) && line > 0 ? line : null };
}

/** The hash for a file and, when given, a line. Slashes stay readable: `#file=lib/x.py&L=12`. */
export function formatHash(path: string, line: number | null): string {
  const file = encodeURIComponent(path).replace(/%2F/gi, "/");
  return `#file=${file}${line ? `&L=${line}` : ""}`;
}
