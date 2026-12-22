import type { ImportanceLevel, RankedTask, TaskId, UrgencyLevel } from "@/api/types";
import { cn } from "@/lib/utils";

const URGENCY_TONES: Record<number, string> = {
  5: "bg-urgency-5 text-urgency-5-foreground",
  3: "bg-urgency-3 text-urgency-3-foreground",
  1: "bg-urgency-1 text-urgency-1-foreground",
} satisfies Record<UrgencyLevel, string>;

const IMPORTANCE_TONES: Record<number, string> = {
  1: "bg-importance-1 text-importance-1-foreground",
  2: "bg-importance-2 text-importance-2-foreground",
  3: "bg-importance-3 text-importance-3-foreground",
  4: "bg-importance-4 text-importance-4-foreground",
  5: "bg-importance-5 text-importance-5-foreground",
} satisfies Record<ImportanceLevel, string>;

interface BadgeProps {
  ranked: RankedTask;
  titleOf: (id: TaskId) => string;
  compact?: boolean;
}

function Mark({ text, label, inherited, tone }: { text: string; label: string; inherited: boolean; tone: string }) {
  return (
    <span
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-6 min-w-9 items-center justify-center rounded-md px-1.5 text-xs font-semibold ring-1 ring-(--badge-edge) ring-inset",
        tone,
        inherited && "outline-2 outline-dashed outline-offset-1 outline-muted-foreground",
      )}
    >
      {text}
      {inherited && "*"}
    </span>
  );
}

function describe(name: string, value: number, source: TaskId | null, titleOf: BadgeProps["titleOf"]) {
  return source ? `${name} ${value}, herdada de ${titleOf(source)}` : `${name} ${value}`;
}

export function UrgencyBadge({ ranked, titleOf, compact = false }: BadgeProps) {
  const { urgency, urgencySource } = ranked.effective;
  return (
    <Mark
      text={compact ? `${urgency}` : `U${urgency}`}
      label={describe("Urgência", urgency, urgencySource, titleOf)}
      inherited={urgencySource !== null}
      tone={URGENCY_TONES[urgency]}
    />
  );
}

export function ImportanceBadge({ ranked, titleOf, compact = false }: BadgeProps) {
  const { importance, importanceSource } = ranked.effective;
  return (
    <Mark
      text={compact ? `${importance}` : `I${importance}`}
      label={describe("Importância", importance, importanceSource, titleOf)}
      inherited={importanceSource !== null}
      tone={IMPORTANCE_TONES[importance]}
    />
  );
}

export function ExtraBadge() {
  return (
    <span
      aria-label="Conhecimento extra"
      title="Conhecimento extra"
      className="inline-flex h-6 items-center rounded-md border border-extra px-1.5 text-xs font-semibold text-extra"
    >
      extra
    </span>
  );
}
