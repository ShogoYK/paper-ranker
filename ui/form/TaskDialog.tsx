import { useId, useRef, useState, type ReactNode } from "react";
import { DIFFICULTY_LEVELS, IMPORTANCE_LEVELS, URGENCY_LEVELS, type DifficultyLevel, type Task, type UrgencyLevel } from "@/api/types";
import { openTasks, prerequisiteLabelOf } from "@/api/snapshot";
import { Notice } from "@/components/Notice";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { commands } from "@/api/commands";
import { messageOf, useLibrary } from "@/library/LibraryProvider";
import { NotesEditor, type NotesEditorHandle } from "@/notes/NotesEditor";
import { DETAIL_FIELDS, detailsSummary } from "./details";
import { emptyForm, formFromTask, toDraft, type FormValues } from "./draft";
import { DURATION_PLACEHOLDER, maskDuration } from "./duration";
import { FieldMark } from "./FieldMark";
import { FieldMessage } from "./FieldMessage";
import { MoreDetails } from "./MoreDetails";
import { PrerequisitePicker } from "./PrerequisitePicker";
import { SegmentedChoice, type SegmentChoice } from "./SegmentedChoice";
import { TagPicker } from "./TagPicker";

const URGENCY_MEANINGS: Record<UrgencyLevel, string> = { 1: "não é urgente", 3: "preciso para a próxima etapa", 5: "urgente imediato" };
const DIFFICULTY_MEANINGS: Record<DifficultyLevel, string> = { 1: "simples ou conhecido", 2: "normal", 3: "denso ou novo" };

const URGENCY_CHOICES: SegmentChoice[] = URGENCY_LEVELS.map((level) => ({ value: String(level), label: String(level), meaning: URGENCY_MEANINGS[level] }));
const IMPORTANCE_CHOICES: SegmentChoice[] = IMPORTANCE_LEVELS.map((level) => ({ value: String(level), label: String(level) }));
const DIFFICULTY_CHOICES: SegmentChoice[] = DIFFICULTY_LEVELS.map((level) => ({ value: String(level), label: String(level), meaning: DIFFICULTY_MEANINGS[level] }));

type FieldErrors = Partial<Record<keyof FormValues, string>>;

type CheckedArticle = { article: string | null } | { message: string };

async function checkArticle(text: string): Promise<CheckedArticle> {
  try {
    return { article: await commands.checkArticle(text) };
  } catch (reason) {
    return { message: messageOf(reason) };
  }
}

const labelIdOf = (fieldId: string) => `${fieldId}-label`;

type FieldProps = { label: string; mark?: "required" | "optional"; hint?: string; focusOnLabelClick?: () => void; children: (id: string) => ReactNode };

function Field({ label, mark, hint, focusOnLabelClick, children }: FieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline gap-1.5">
        <Label id={labelIdOf(id)} htmlFor={focusOnLabelClick ? undefined : id} onClick={focusOnLabelClick} className="text-[13px] font-semibold">
          {label}
        </Label>
        {mark && <FieldMark kind={mark} hint={hint} />}
      </div>
      {children(id)}
    </div>
  );
}

export function TaskDialog({ task, onClose }: { task: Task | null; onClose: () => void }) {
  const library = useLibrary();
  const [values, setValues] = useState<FormValues>(() => (task ? formFromTask(task) : emptyForm()));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [checkingArticle, setCheckingArticle] = useState(false);
  const closed = useRef(false);
  const close = () => {
    closed.current = true;
    onClose();
  };
  const extraHintId = useId();
  const deadlineField = useRef<HTMLInputElement>(null);
  const notesEditor = useRef<NotesEditorHandle>(null);
  const set = <K extends keyof FormValues>(key: K) => (value: FormValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const candidates = openTasks(library.snapshot).filter((ranked) => ranked.task.id !== task?.id);

  const submit = async () => {
    const result = toDraft(values, deadlineField.current?.validity.badInput ?? false);
    if ("field" in result) {
      setFieldErrors({ [result.field]: result.message });
      if ((DETAIL_FIELDS as readonly string[]).includes(result.field)) setDetailsOpen(true);
      return;
    }
    setCheckingArticle(true);
    const checked = await checkArticle(values.article);
    setCheckingArticle(false);
    if (closed.current) return;
    if ("message" in checked) {
      setFieldErrors({ article: checked.message });
      return;
    }
    setFieldErrors({});
    const outcome = await library.save(task?.id ?? null, { ...result.draft, article: checked.article });
    if (outcome.kind === "failed") setRefusal(outcome.message);
    if (outcome.kind === "done") onClose();
  };

  const chooseArticle = async () => {
    try {
      const path = await commands.pickArticle();
      if (path !== null) set("article")(path);
    } catch (reason) {
      setFieldErrors({ article: messageOf(reason) });
    }
  };

  const numberField = (key: "pages" | "minutes", label: string, mask: (typed: string) => string = (typed) => typed, inputClassName?: string, placeholder?: string) => (
    <Field label={label}>
      {(id) => (
        <>
          <Input
            id={id}
            inputMode="numeric"
            className={inputClassName}
            placeholder={placeholder}
            value={values[key]}
            aria-invalid={Boolean(fieldErrors[key])}
            aria-describedby={fieldErrors[key] ? `${id}-error` : undefined}
            onChange={(event) => set(key)(mask(event.target.value))}
          />
          <FieldMessage id={`${id}-error`} message={fieldErrors[key]} />
        </>
      )}
    </Field>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent aria-describedby={undefined} showCloseButton={false} className="max-h-[90vh] gap-0 overflow-y-auto rounded-[14px] bg-card px-6 pt-[22px] pb-5 sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="font-title text-[22px] font-semibold">{task ? "Editar tarefa" : "Nova tarefa"}</DialogTitle>
        </DialogHeader>
        <form
          noValidate
          className="mt-1.5 flex flex-col gap-3.5"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <Field label="Título" mark="required">
            {(id) => (
              <Input id={id} autoFocus required placeholder="Ex.: Ler artigo do Foucault" value={values.title} onChange={(e) => set("title")(e.target.value)} />
            )}
          </Field>
          <div className="grid grid-cols-2 gap-x-3.5">
            <SegmentedChoice legend="Urgência" name="urgency" choices={URGENCY_CHOICES} value={values.urgency} required error={fieldErrors.urgency} onChange={set("urgency")} />
            <SegmentedChoice legend="Importância" name="importance" choices={IMPORTANCE_CHOICES} value={values.importance} required error={fieldErrors.importance} onChange={set("importance")} />
          </div>
          <Field label="Pré-requisitos" mark="optional">
            {(id) => (
              <PrerequisitePicker
                inputId={id}
                candidates={candidates}
                chosen={values.prerequisites}
                labelOf={prerequisiteLabelOf(library.snapshot)}
                onChange={set("prerequisites")}
              />
            )}
          </Field>
          <Field label="Notas" mark="optional" focusOnLabelClick={() => notesEditor.current?.focus()}>
            {(id) => <NotesEditor ref={notesEditor} id={id} labelledBy={labelIdOf(id)} placeholder="O que lembrar sobre esta tarefa" defaultValue={values.notes} onChange={set("notes")} />}
          </Field>
          <Field label="Artigo" mark="optional" hint="arquivo no computador ou link">
            {(id) => (
              <>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <Input
                    id={id}
                    className="text-ellipsis md:text-[13px] md:placeholder:text-sm"
                    placeholder="Cole o caminho ou o link"
                    title={values.article || undefined}
                    value={values.article}
                    aria-invalid={Boolean(fieldErrors.article)}
                    aria-describedby={fieldErrors.article ? `${id}-error` : undefined}
                    onChange={(e) => set("article")(e.target.value)}
                  />
                  <Button type="button" variant="outline" className="h-9" onClick={() => void chooseArticle()}>
                    Escolher arquivo…
                  </Button>
                </div>
                <FieldMessage id={`${id}-error`} message={fieldErrors.article} />
              </>
            )}
          </Field>
          <div className="mt-0.5 flex items-center gap-2">
            <label className="flex items-center gap-2 text-[13.5px] font-medium">
              <input
                type="checkbox"
                className="size-4 accent-foreground"
                aria-describedby={extraHintId}
                checked={values.extra}
                onChange={(e) => set("extra")(e.target.checked)}
              />
              Conhecimento extra
            </label>
            <span id={extraHintId} className="text-[11.5px] text-muted-foreground">
              fora da fila principal
            </span>
          </div>
          <Field label="Tags" mark="optional">
            {(id) => <TagPicker inputId={id} chosen={values.otherTags} onChange={set("otherTags")} />}
          </Field>
          <MoreDetails open={detailsOpen} onOpenChange={setDetailsOpen} summary={detailsSummary(values, new Date())}>
            <div className="grid grid-cols-[minmax(0,1fr)_5.5em] items-start gap-x-3.5">
              <SegmentedChoice
                legend="Dificuldade"
                name="difficulty"
                choices={DIFFICULTY_CHOICES}
                value={values.difficulty}
                deselectable
                error={fieldErrors.difficulty}
                onChange={set("difficulty")}
              />
              {numberField("pages", "Páginas", undefined, "text-center")}
            </div>
            <div className="grid grid-cols-2 items-start gap-x-3.5">
              {numberField("minutes", "Tempo estimado", maskDuration, undefined, DURATION_PLACEHOLDER)}
              <Field label="Prazo">
                {(id) => (
                  <>
                    <Input
                      ref={deadlineField}
                      id={id}
                      type="date"
                      value={values.deadline}
                      aria-invalid={Boolean(fieldErrors.deadline)}
                      aria-describedby={fieldErrors.deadline ? `${id}-error` : undefined}
                      onChange={(e) => set("deadline")(e.target.value)}
                    />
                    <FieldMessage id={`${id}-error`} message={fieldErrors.deadline} />
                  </>
                )}
              </Field>
            </div>
          </MoreDetails>
          {refusal && <Notice>{refusal}</Notice>}
          <DialogFooter className="mt-1.5 gap-2">
            <Button type="button" variant="outline" onClick={close}>
              Cancelar
            </Button>
            <Button type="submit" disabled={library.busy || checkingArticle}>
              {task ? "Salvar" : "Criar tarefa"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
