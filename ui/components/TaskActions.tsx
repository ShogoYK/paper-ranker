import type { Action, RankedTask } from "@/api/types";
import { Button } from "@/components/ui/button";
import { useLibrary, type Library } from "@/library/LibraryProvider";
import { TaskMenu } from "./TaskMenu";

type Variant = "default" | "outline" | "ghost";

const STATUS_ACTIONS: Record<Action, { verb: string; variant: Variant; run: (library: Library) => (id: string) => Promise<void> }> = {
  start: { verb: "Começar", variant: "outline", run: (library) => library.start },
  pause: { verb: "Pausar", variant: "outline", run: (library) => library.pause },
  complete: { verb: "Concluir", variant: "default", run: (library) => library.complete },
  reopen: { verb: "Reabrir", variant: "outline", run: (library) => library.reopen },
};

const LAYOUT_CLASSES = { wrap: "flex flex-wrap items-center gap-1.5", row: "flex items-center gap-1.5" } as const;

export function TaskActions({ ranked, layout = "wrap" }: { ranked: RankedTask; layout?: keyof typeof LAYOUT_CLASSES }) {
  const library = useLibrary();
  const { id, title } = ranked.task;
  const button = (verb: string, run: () => void, variant: Variant) => (
    <Button key={verb} size="sm" variant={variant} aria-label={`${verb} “${title}”`} disabled={library.busy} onClick={run}>
      {verb}
    </Button>
  );
  return (
    <div className={LAYOUT_CLASSES[layout]}>
      {ranked.actions.map((action) => {
        const { verb, variant, run } = STATUS_ACTIONS[action];
        return button(verb, () => void run(library)(id), variant);
      })}
      <TaskMenu ranked={ranked} />
    </div>
  );
}
