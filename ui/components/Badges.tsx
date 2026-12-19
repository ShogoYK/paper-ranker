import type { ImportanceLevel, RankedTask, TaskId, UrgencyLevel } from "@/api/types";
import { cn } from "@/lib/utils";

const URGENCY_TONES: Record<number, string> = {
  5: "bg-urgency-5 text-white",
  3: "bg-urgency-3 text-foreground",
  1: "bg-urgency-1 text-foreground",
} satisfies Record<UrgencyLevel, string>;

const IMPORTANCE_TONES: Record<number, string> = {
  1: "bg-importance-1 text-foreground",
  2: "bg-importance-2 text-foreground",
  3: "bg-importance-3 text-foreground",
  4: "bg-importance-4 text-white",
  5: "bg-importance-5 text-white",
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
        "inline-flex h-6 min-w-9 items-center justify-center rounded-sm px-1.5 text-xs font-semibold",
        tone,
        inherited && "outline-2 outline-dashed outline-offset-1 outline-foreground/50",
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
      className="inline-flex h-6 items-center rounded-sm border border-extra px-1.5 text-xs font-semibold text-extra"
    >
      extra
    </span>
  );
}
