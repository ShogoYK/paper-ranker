import { useId, useRef, useState, type ReactNode } from "react";
import { DIFFICULTY_LEVELS, IMPORTANCE_LEVELS, URGENCY_LEVELS, type DifficultyLevel, type Task, type UrgencyLevel } from "@/api/types";
import { allTasks, prerequisiteLabelOf } from "@/api/snapshot";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useLibrary } from "@/library/LibraryProvider";
import { DETAIL_FIELDS, detailsSummary } from "./details";
import { emptyForm, formFromTask, toDraft, type FormValues } from "./draft";
import { FieldMark } from "./FieldMark";
import { MoreDetails } from "./MoreDetails";
import { PrerequisitePicker } from "./PrerequisitePicker";
import { SegmentedChoice, type SegmentChoice } from "./SegmentedChoice";

const URGENCY_MEANINGS: Record<UrgencyLevel, string> = { 1: "não é urgente", 3: "preciso para a próxima etapa", 5: "urgente imediato" };
const DIFFICULTY_MEANINGS: Record<DifficultyLevel, string> = { 1: "simples ou conhecido", 2: "normal", 3: "denso ou novo" };

const URGENCY_CHOICES: SegmentChoice[] = URGENCY_LEVELS.map((level) => ({ value: String(level), label: String(level), meaning: URGENCY_MEANINGS[level] }));
const IMPORTANCE_CHOICES: SegmentChoice[] = IMPORTANCE_LEVELS.map((level) => ({ value: String(level), label: String(level) }));
const DIFFICULTY_CHOICES: SegmentChoice[] = [
  { value: "", label: "Sem dificuldade", shown: "—" },
  ...DIFFICULTY_LEVELS.map((level) => ({ value: String(level), label: String(level), meaning: DIFFICULTY_MEANINGS[level] })),
];

type FieldErrors = Partial<Record<keyof FormValues, string>>;

function FieldMessage({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  );
}

function Field({ label, mark, children }: { label: string; mark?: "required" | "optional"; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline gap-1.5">
        <Label htmlFor={id}>{label}</Label>
        {mark && <FieldMark kind={mark} />}
      </div>
      {children(id)}
    </div>
  );
}

type TaskDialogProps = { onClose: () => void } & ({ task: null } | { task: Task; onDelete: (task: Task) => void });

export function TaskDialog(props: TaskDialogProps) {
  const { task, onClose } = props;
  const library = useLibrary();
  const [values, setValues] = useState<FormValues>(() => (task ? formFromTask(task) : emptyForm()));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const prerequisitesLabelId = useId();
  const deadlineField = useRef<HTMLInputElement>(null);
  const set = <K extends keyof FormValues>(key: K) => (value: FormValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const candidates = allTasks(library.snapshot).filter((ranked) => ranked.task.id !== task?.id);

  const submit = async () => {
    const result = toDraft(values, deadlineField.current?.validity.badInput ?? false);
    if ("field" in result) {
      setFieldErrors({ [result.field]: result.message });
      if ((DETAIL_FIELDS as readonly string[]).includes(result.field)) setDetailsOpen(true);
      return;
    }
    setFieldErrors({});
    const outcome = await library.save(task?.id ?? null, result.draft);
    if (outcome.kind === "failed") setRefusal(outcome.message);
    if (outcome.kind === "done") onClose();
  };

  const numberField = (key: "pages" | "minutes", label: string) => (
    <Field label={label}>
      {(id) => (
        <>
          <Input
            id={id}
            inputMode="numeric"
            value={values[key]}
            aria-invalid={Boolean(fieldErrors[key])}
            aria-describedby={fieldErrors[key] ? `${id}-error` : undefined}
            onChange={(event) => set(key)(event.target.value)}
          />
          <FieldMessage id={`${id}-error`} message={fieldErrors[key]} />
        </>
      )}
    </Field>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-card sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-title text-xl">{task ? "Editar tarefa" : "Nova tarefa"}</DialogTitle>
          <DialogDescription>Só título, urgência e importância são obrigatórios.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <Field label="Título" mark="required">
            {(id) => (
              <Input id={id} autoFocus required className="font-title text-lg" value={values.title} onChange={(e) => set("title")(e.target.value)} />
            )}
          </Field>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-[3fr_2fr]">
            <SegmentedChoice legend="Urgência" name="urgency" choices={URGENCY_CHOICES} value={values.urgency} required error={fieldErrors.urgency} onChange={set("urgency")} />
            <SegmentedChoice legend="Importância" name="importance" choices={IMPORTANCE_CHOICES} value={values.importance} required error={fieldErrors.importance} onChange={set("importance")} />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline gap-1.5">
              <span id={prerequisitesLabelId} className="text-sm font-semibold">
                Pré-requisitos
              </span>
              <FieldMark kind="optional" />
            </div>
            <div role="group" aria-labelledby={prerequisitesLabelId}>
              <PrerequisitePicker
                candidates={candidates}
                chosen={values.prerequisites}
                labelOf={prerequisiteLabelOf(library.snapshot)}
                onChange={set("prerequisites")}
              />
            </div>
          </div>
          <Field label="Notas" mark="optional">
            {(id) => <Textarea id={id} value={values.notes} onChange={(e) => set("notes")(e.target.value)} />}
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-primary" checked={values.extra} onChange={(e) => set("extra")(e.target.checked)} />
            Conhecimento extra
          </label>
          <MoreDetails open={detailsOpen} onOpenChange={setDetailsOpen} summary={detailsSummary(values, new Date())}>
            <SegmentedChoice legend="Dificuldade" name="difficulty" choices={DIFFICULTY_CHOICES} value={values.difficulty} error={fieldErrors.difficulty} onChange={set("difficulty")} />
            {numberField("pages", "Páginas")}
            {numberField("minutes", "Tempo estimado (min)")}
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
          </MoreDetails>
          {refusal && (
            <p role="alert" className="border-l-4 border-destructive bg-muted px-3 py-2 text-sm">
              {refusal}
            </p>
          )}
          <DialogFooter className="items-center sm:justify-between">
            {props.task ? (
              <Button type="button" variant="ghost" className="text-destructive" onClick={() => props.onDelete(props.task)}>
                Excluir
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="submit" disabled={library.busy}>
                {task ? "Salvar" : "Criar tarefa"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
