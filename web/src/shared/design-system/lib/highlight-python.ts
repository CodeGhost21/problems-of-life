/**
 * How a totum program is coloured: the same rules as the totum site (site/src/lib/highlighting.ts).
 *
 * Python's own parser finds what each piece of text is: a keyword, a string, the name of a new
 * function. The names totum gives a program are then told apart by their text, as the parser cannot
 * know them: words such as `molecule`, elements such as `C`, molecules such as `water`
 * (totum-vocabulary.json, read from the commit we pin). Runs on the server only.
 */
import { highlightTree, styleTags, tagHighlighter, tags } from "@lezer/highlight";
import { parser } from "@lezer/python";
import vocabulary from "./totum-vocabulary.json";

/** What Python's parser leaves untold: decorators such as `@theorem`, and docstrings. */
const programTags = styleTags({
  "Decorator/VariableName Decorator/MemberExpression/PropertyName": tags.meta,
  // A string on a line of its own can only be there to be read.
  "ExpressionStatement/String": tags.docString,
});

const highlighter = tagHighlighter([
  { tag: tags.lineComment, class: "tok-comment" },
  { tag: tags.docString, class: "tok-docstring" },
  { tag: [tags.string, tags.special(tags.string)], class: "tok-string" },
  { tag: [tags.number, tags.bool, tags.null], class: "tok-number" },
  { tag: tags.meta, class: "tok-mark" },
  {
    tag: [tags.controlKeyword, tags.operatorKeyword, tags.definitionKeyword, tags.moduleKeyword, tags.keyword],
    class: "tok-keyword",
  },
  { tag: [tags.function(tags.definition(tags.variableName)), tags.definition(tags.className)], class: "tok-definition" },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], class: "tok-call" },
  { tag: tags.variableName, class: "tok-name" },
  {
    tag: [tags.arithmeticOperator, tags.bitwiseOperator, tags.compareOperator, tags.updateOperator, tags.definitionOperator],
    class: "tok-operator",
  },
  {
    tag: [tags.paren, tags.squareBracket, tags.brace, tags.separator, tags.derefOperator, tags.punctuation],
    class: "tok-punctuation",
  },
]);

/** Python's own functions, which every program has without importing them. */
const builtins = new Set(
  "abs all any bool dict divmod enumerate filter float frozenset int isinstance len list map max min next pow print range repr reversed round set sorted str sum tuple type zip".split(" "),
);
const words = new Set(vocabulary.words);
const elements = new Set(vocabulary.elements);
const molecules = new Set(vocabulary.molecules);

function nameClass(name: string, parsed: string): string {
  if (elements.has(name)) return "tok-element";
  if (molecules.has(name)) return "tok-molecule";
  if (words.has(name)) return "tok-word";
  if (builtins.has(name)) return "tok-builtin";
  return parsed;
}

const names = new Set(["tok-name", "tok-call"]);

/** A program as stretches of text, each with its class or none, in order. Joined, they are the source. */
export function highlightPython(source: string): [string, string | undefined][] {
  const parts: [string, string | undefined][] = [];
  let end = 0;
  const paint = (from: number, to: number, className: string) => {
    if (from > end) parts.push([source.slice(end, from), undefined]);
    parts.push([source.slice(from, to), className]);
    end = to;
  };
  const tree = parser.configure({ props: [programTags] }).parse(source);
  highlightTree(tree, highlighter, (start, stop, className) => {
    if (!names.has(className)) return paint(start, stop, className);
    // Neighbouring names may come as one stretch, so each is looked up alone.
    for (const word of source.slice(start, stop).matchAll(/\w+/g)) {
      const kind = nameClass(word[0], className);
      // A program's own variables keep the text colour.
      if (kind !== "tok-name") paint(start + word.index, start + word.index + word[0].length, kind);
    }
  });
  if (end < source.length) parts.push([source.slice(end), undefined]);
  return parts;
}
