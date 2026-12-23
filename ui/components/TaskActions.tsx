import type { Action, RankedTask } from "@/api/types";
import { Button } from "@/components/ui/button";
import { useLibrary, type Library } from "@/library/LibraryProvider";
import { cn } from "@/lib/utils";
import { OpenArticleButton } from "./ArticleLink";
import { TaskMenu } from "./TaskMenu";

type Variant = "default" | "outline" | "ghost";

const STATUS_ACTIONS: Record<Action, { verb: string; variant: Variant; run: (library: Library) => (id: string) => Promise<void> }> = {
  start: { verb: "Começar", variant: "outline", run: (library) => library.start },
  pause: { verb: "Pausar", variant: "outline", run: (library) => library.pause },
  complete: { verb: "Concluir", variant: "default", run: (library) => library.complete },
  reopen: { verb: "Reabrir", variant: "outline", run: (library) => library.reopen },
};

const LAYOUT_CLASSES = { wrap: "flex flex-wrap items-center", row: "flex items-center" } as const;

type ActionOrder = "core" | "primaryFirst";

const isPrimary = (action: Action) => STATUS_ACTIONS[action].variant === "default";

const ordered = (actions: Action[], order: ActionOrder) =>
  order === "primaryFirst" ? [...actions.filter(isPrimary), ...actions.filter((action) => !isPrimary(action))] : actions;

interface TaskActionsProps {
  ranked: RankedTask;
  layout?: keyof typeof LAYOUT_CLASSES;
  order?: ActionOrder;
  size?: "default" | "sm";
  withArticleButton?: boolean;
}

export function TaskActions({ ranked, layout = "wrap", order = "core", size = "sm", withArticleButton = false }: TaskActionsProps) {
  const library = useLibrary();
  const { id, title } = ranked.task;
  const button = (verb: string, run: () => void, variant: Variant) => (
    <Button key={verb} size={size} variant={variant} aria-label={`${verb} “${title}”`} disabled={library.busy} onClick={run}>
      {verb}
    </Button>
  );
  return (
    <div className={cn(LAYOUT_CLASSES[layout], size === "default" ? "gap-2" : "gap-1.5")}>
      {ordered(ranked.actions, order).map((action) => {
        const { verb, variant, run } = STATUS_ACTIONS[action];
        return button(verb, () => void run(library)(id), variant);
      })}
      {withArticleButton && <OpenArticleButton ranked={ranked} size={size} />}
      <TaskMenu ranked={ranked} size={size} />
    </div>
  );
}
