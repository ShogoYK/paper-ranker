export type NoteSpan = { text: string; bold: boolean; italic: boolean };
export type NoteLine = NoteSpan[];

const BOLD = "**";
const ITALIC = "*";
const TOKEN = /\\[\\*]|\*\*|\*|\\|[^\\*]+/g;
const ESCAPE = /^\\[\\*]$/;
const SPECIAL = /[\\*]/g;

const sameMarks = (a: NoteSpan, b: NoteSpan) => a.bold === b.bold && a.italic === b.italic;

function joined(spans: NoteSpan[]): NoteLine {
  const line: NoteLine = [];
  for (const span of spans) {
    if (span.text === "") continue;
    const previous = line.at(-1);
    if (previous && sameMarks(previous, span)) previous.text += span.text;
    else line.push({ ...span });
  }
  return line;
}

function parseLine(source: string): NoteLine {
  const spans: NoteSpan[] = [];
  let bold = false;
  let italic = false;
  for (const [token] of source.matchAll(TOKEN)) {
    if (token === BOLD) bold = !bold;
    else if (token === ITALIC) italic = !italic;
    else spans.push({ text: ESCAPE.test(token) ? token.slice(1) : token, bold, italic });
  }
  return joined(spans);
}

function serializeLine(spans: NoteLine): string {
  let text = "";
  let bold = false;
  let italic = false;
  const switchTo = (next: { bold: boolean; italic: boolean }) => {
    if (next.bold !== bold) text += BOLD;
    if (next.italic !== italic) text += ITALIC;
    ({ bold, italic } = next);
  };
  for (const span of joined(spans)) {
    switchTo(span);
    text += span.text.replace(SPECIAL, "\\$&");
  }
  switchTo({ bold: false, italic: false });
  return text;
}

export function parseNotes(text: string): NoteLine[] {
  return text.split("\n").map(parseLine);
}

export function serializeNotes(lines: NoteLine[]): string {
  return lines.map(serializeLine).join("\n");
}

export function plainNotes(text: string): string {
  return parseNotes(text)
    .map((line) => line.map((span) => span.text).join(""))
    .join("\n");
}
