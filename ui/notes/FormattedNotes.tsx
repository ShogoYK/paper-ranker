import { Fragment } from "react";
import { parseNotes, type NoteSpan } from "./format";

function marked({ text, bold, italic }: NoteSpan) {
  const content = italic ? <em>{text}</em> : text;
  return bold ? <strong>{content}</strong> : content;
}

export function FormattedNotes({ text }: { text: string }) {
  return parseNotes(text).map((line, row) => (
    <Fragment key={row}>
      {row > 0 && "\n"}
      {line.map((span, index) => (
        <Fragment key={index}>{marked(span)}</Fragment>
      ))}
    </Fragment>
  ));
}
