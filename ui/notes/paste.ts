import { Fragment, Slice, type Node as ProseMirrorNode, type ResolvedPos, type Schema } from "@tiptap/pm/model";

const PASTED_LINE_BREAK = /\r\n?|\n/;
const LINE_SEPARATOR = "\u2028";
const LEADING_SOURCE_SPACE = /^[ \t\r\n\f]+/;

export function plainTextAsLines(text: string, $context: ResolvedPos): Slice {
  const { schema } = $context.doc.type;
  const marks = $context.marks();
  const paragraphs = text.split(PASTED_LINE_BREAK).map((line) => schema.nodes.paragraph.create(null, line ? schema.text(line, marks) : null));
  return Slice.maxOpen(Fragment.from(paragraphs));
}

export function htmlBreaksAsSeparators(html: string): string {
  const { body } = new DOMParser().parseFromString(html, "text/html");
  for (const lineBreak of body.querySelectorAll("br")) {
    const following = lineBreak.nextSibling;
    if (following instanceof Text) following.data = following.data.replace(LEADING_SOURCE_SPACE, "");
    lineBreak.replaceWith(LINE_SEPARATOR);
  }
  return body.innerHTML;
}

function splitAtSeparators(paragraph: ProseMirrorNode, schema: Schema): ProseMirrorNode[] {
  const lines: ProseMirrorNode[][] = [[]];
  paragraph.forEach((inline) => {
    (inline.text ?? "").split(LINE_SEPARATOR).forEach((piece, index) => {
      if (index > 0) lines.push([]);
      if (piece) lines[lines.length - 1].push(schema.text(piece, inline.marks));
    });
  });
  if (lines.length > 1 && lines[lines.length - 1].length === 0) lines.pop();
  return lines.map((content) => paragraph.type.create(null, content));
}

export function separatorsAsLines(slice: Slice, schema: Schema): Slice {
  const { content } = slice;
  if (!content.textBetween(0, content.size).includes(LINE_SEPARATOR)) return slice;
  const paragraphs = content.firstChild?.isInline ? [schema.nodes.paragraph.create(null, content)] : content.content;
  return Slice.maxOpen(Fragment.from(paragraphs.flatMap((paragraph) => splitAtSeparators(paragraph, schema))));
}
