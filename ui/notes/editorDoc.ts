import type { JSONContent } from "@tiptap/react";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import Bold from "@tiptap/extension-bold";
import Italic from "@tiptap/extension-italic";
import { parseNotes, serializeNotes, type NoteLine, type NoteSpan } from "./format";

export const BOLD_MARK = Bold.name;
export const ITALIC_MARK = Italic.name;

function textFromSpan({ text, bold, italic }: NoteSpan): JSONContent {
  const marks = [...(bold ? [{ type: BOLD_MARK }] : []), ...(italic ? [{ type: ITALIC_MARK }] : [])];
  return { type: "text", text, marks };
}

export function docFromNotes(text: string): JSONContent {
  return {
    type: "doc",
    content: parseNotes(text).map((line) => ({ type: "paragraph", content: line.map(textFromSpan) })),
  };
}

function lineFromParagraph(paragraph: ProseMirrorNode): NoteLine {
  const line: NoteLine = [];
  paragraph.forEach((inline) => {
    const hasMark = (name: string) => inline.marks.some((mark) => mark.type.name === name);
    line.push({ text: inline.text ?? "", bold: hasMark(BOLD_MARK), italic: hasMark(ITALIC_MARK) });
  });
  return line;
}

export function notesFromDoc(doc: ProseMirrorNode): string {
  const lines: NoteLine[] = [];
  doc.forEach((paragraph) => lines.push(lineFromParagraph(paragraph)));
  return serializeNotes(lines);
}
