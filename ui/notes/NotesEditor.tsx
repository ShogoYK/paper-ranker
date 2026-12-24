import { useImperativeHandle, type ReactNode, type Ref } from "react";
import { EditorContent, Extension, useEditor, useEditorState, type Editor } from "@tiptap/react";
import Document from "@tiptap/extension-document";
import Paragraph from "@tiptap/extension-paragraph";
import Text from "@tiptap/extension-text";
import Bold from "@tiptap/extension-bold";
import Italic from "@tiptap/extension-italic";
import { Placeholder, UndoRedo } from "@tiptap/extensions";
import { Fragment, Slice, type ResolvedPos } from "@tiptap/pm/model";
import { Italic as ItalicIcon } from "lucide-react";
import { BOLD_MARK, ITALIC_MARK, docFromNotes, notesFromDoc } from "./editorDoc";

const PASTED_LINE_BREAK = /\r\n?|\n/;

const ShiftEnterSplitsLine = Extension.create({
  name: "shiftEnterSplitsLine",
  addKeyboardShortcuts() {
    return { "Shift-Enter": ({ editor }) => editor.commands.keyboardShortcut("Enter") };
  },
});

function plainTextAsLines(text: string, $context: ResolvedPos): Slice {
  const { schema } = $context.doc.type;
  const marks = $context.marks();
  const paragraphs = text.split(PASTED_LINE_BREAK).map((line) => schema.nodes.paragraph.create(null, line ? schema.text(line, marks) : null));
  return Slice.maxOpen(Fragment.from(paragraphs));
}

export type NotesEditorHandle = { focus: () => void };

function MarkButton({ editor, mark, label, shortcut, onToggle, children }: { editor: Editor; mark: string; label: string; shortcut: string; onToggle: () => void; children: ReactNode }) {
  const active = useEditorState({ editor, selector: ({ editor: current }) => current.isActive(mark) });
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      title={`${label} (${shortcut})`}
      aria-pressed={active}
      className="flex h-[22px] w-6 items-center justify-center rounded-[5px] text-[13px] text-muted-foreground hover:text-foreground aria-pressed:bg-muted aria-pressed:font-semibold aria-pressed:text-foreground"
      onMouseDown={(event) => event.preventDefault()}
      onClick={onToggle}
    >
      {children}
    </button>
  );
}

type NotesEditorProps = { ref: Ref<NotesEditorHandle>; id: string; labelledBy: string; placeholder: string; defaultValue: string; onChange: (notes: string) => void };

export function NotesEditor({ ref, id, labelledBy, placeholder, defaultValue, onChange }: NotesEditorProps) {
  const editor = useEditor({
    extensions: [Document, Paragraph, Text, Bold, Italic, UndoRedo, Placeholder.configure({ placeholder }), ShiftEnterSplitsLine],
    content: docFromNotes(defaultValue),
    enableInputRules: false,
    enablePasteRules: false,
    editorProps: {
      attributes: {
        id,
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": labelledBy,
        "aria-placeholder": placeholder,
        class: "notes-editor flex-1 px-3 py-2 text-base outline-none md:text-sm",
      },
      clipboardTextParser: plainTextAsLines,
    },
    onUpdate: ({ editor: current }) => onChange(notesFromDoc(current.state.doc)),
  });
  useImperativeHandle(ref, () => ({ focus: () => editor.view.focus() }), [editor]);

  return (
    <div className="flex min-h-16 w-full flex-col rounded-lg border border-input bg-background transition-[color,box-shadow] focus-within:border-ring focus-within:ring-1 focus-within:ring-ring">
      <div className="flex gap-0.5 border-b border-muted px-1 py-[3px]">
        <MarkButton editor={editor} mark={BOLD_MARK} label="Negrito" shortcut="Ctrl+B" onToggle={() => editor.chain().focus().toggleBold().run()}>
          <b>B</b>
        </MarkButton>
        <MarkButton editor={editor} mark={ITALIC_MARK} label="Itálico" shortcut="Ctrl+I" onToggle={() => editor.chain().focus().toggleItalic().run()}>
          <ItalicIcon size={14} strokeWidth={2.25} aria-hidden />
        </MarkButton>
      </div>
      <EditorContent editor={editor} className="flex flex-1 flex-col" />
    </div>
  );
}
