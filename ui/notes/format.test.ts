import { parseNotes, plainNotes, serializeNotes, type NoteLine, type NoteSpan } from "./format";

const span = (text: string, marks: "" | "b" | "i" | "bi" = ""): NoteSpan => ({
  text,
  bold: marks.includes("b"),
  italic: marks.includes("i"),
});

const canonical: [string, string, NoteLine[]][] = [
  ["empty text", "", [[]]],
  ["plain text", "revisar a seção 3", [[span("revisar a seção 3")]]],
  ["bold", "ler **hoje** cedo", [[span("ler "), span("hoje", "b"), span(" cedo")]]],
  ["italic", "o livro *Dom Casmurro*", [[span("o livro "), span("Dom Casmurro", "i")]]],
  ["both in one span", "***x***", [[span("x", "bi")]]],
  ["italic inside bold", "**a *b* c**", [[span("a ", "b"), span("b", "bi"), span(" c", "b")]]],
  ["bold inside italic", "*a **b** c*", [[span("a ", "i"), span("b", "bi"), span(" c", "i")]]],
  ["bold touching italic", "**a***b*", [[span("a", "b"), span("b", "i")]]],
  ["literal asterisk", "p \\* q", [[span("p * q")]]],
  ["literal backslash", "C:\\\\pasta", [[span("C:\\pasta")]]],
  ["literal asterisks inside bold", "**\\*nota\\***", [[span("*nota*", "b")]]],
  ["literal backslash before a marker", "\\\\**x**", [[span("\\"), span("x", "b")]]],
  ["lines", "**um**\n*dois*", [[span("um", "b")], [span("dois", "i")]]],
  ["blank lines", "\na\n\n\nb\n", [[], [span("a")], [], [], [span("b")], []]],
];

test.each(canonical)("%s is read into spans", (_, text, lines) => {
  expect(parseNotes(text)).toEqual(lines);
});

test.each(canonical)("%s is written back as the same text", (_, text, lines) => {
  expect(serializeNotes(lines)).toBe(text);
  expect(serializeNotes(parseNotes(text))).toBe(text);
});

test.each([
  ["a backslash before another character stays", "\\x", [[span("\\x")]], "\\\\x"],
  ["a backslash at the end stays", "fim\\", [[span("fim\\")]], "fim\\\\"],
  ["an open bold closes at the end of the line", "a **b", [[span("a "), span("b", "b")]], "a **b**"],
  ["an open italic closes at the end of the line", "*b", [[span("b", "i")]], "*b*"],
  ["an open marker does not cross lines", "**a\nb**", [[span("a", "b")], [span("b")]], "**a**\nb"],
  ["neighbours with the same marks are joined", "**a****b**", [[span("ab", "b")]], "**ab**"],
  ["markers around nothing disappear", "a****b", [[span("ab")]], "ab"],
  ["a lone marker disappears", "**", [[]], ""],
  ["closing order does not matter", "***x** y*", [[span("x", "bi"), span(" y", "i")]], "***x** y*"],
  ["italic opened first becomes bold first", "*a **b***", [[span("a ", "i"), span("b", "bi")]], "*a **b***"],
] satisfies [string, string, NoteLine[], string][])("%s", (_, text, lines, written) => {
  expect(parseNotes(text)).toEqual(lines);
  expect(serializeNotes(parseNotes(text))).toBe(written);
  expect(parseNotes(written)).toEqual(lines);
});

test("writing drops empty spans and marks only where the formatting changes", () => {
  const lines = [[span("", "b"), span("a", "b"), span("", "i"), span("b", "b")], [span("", "bi")]];
  expect(serializeNotes(lines)).toBe("**ab**\n");
});

test("writing does not change the lines it receives", () => {
  const lines = [[span("a", "b"), span("b", "b")]];
  serializeNotes(lines);
  expect(lines).toEqual([[span("a", "b"), span("b", "b")]]);
});

test("every mix of marks and special characters is read back as written", () => {
  const marks = ["", "b", "i", "bi"] as const;
  const texts = ["a", "*", "**", "\\", "\\*", " "];
  const spans = marks.flatMap((mark) => texts.map((text) => span(text, mark)));
  for (const first of spans)
    for (const second of spans) {
      if (first.bold === second.bold && first.italic === second.italic) continue;
      const lines = [[first, second], [second]];
      expect(parseNotes(serializeNotes(lines))).toEqual(lines);
    }
});

test("no lines is the empty text", () => {
  expect(serializeNotes([])).toBe("");
});

test("plain text has no markers nor escapes and keeps the lines", () => {
  expect(plainNotes("**Ler** *Dom Casmurro*\n\n2 \\* 3 \\\\ fim **aberto")).toBe("Ler Dom Casmurro\n\n2 * 3 \\ fim aberto");
  expect(plainNotes("")).toBe("");
});
