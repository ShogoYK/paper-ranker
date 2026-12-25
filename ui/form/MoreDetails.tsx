import { useId, type ReactNode } from "react";

export const DETAILS_BOX = "mt-2.5 flex flex-col gap-3.5 rounded-[10px] border border-muted bg-background px-3.5 pt-3 pb-3.5";

interface MoreDetailsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  summary: string;
  children: ReactNode;
}

export function MoreDetails({ open, onOpenChange, summary, children }: MoreDetailsProps) {
  const buttonId = useId();
  const regionId = useId();
  return (
    <div className="mt-0.5 flex flex-col border-t border-muted pt-3">
      <button
        id={buttonId}
        type="button"
        aria-expanded={open}
        aria-controls={regionId}
        className="flex items-baseline gap-1.5 self-start rounded-sm text-sm font-semibold"
        onClick={() => onOpenChange(!open)}
      >
        <span aria-hidden className="text-[10px] text-muted-foreground">
          {open ? "▾" : "▸"}
        </span>
        <span>
          {open ? "Mais detalhes" : "Mais detalhes · "}
          {!open && <span className="text-[12.5px] font-normal text-muted-foreground">{summary}</span>}
        </span>
      </button>
      <div
        id={regionId}
        role="region"
        aria-labelledby={buttonId}
        hidden={!open}
        className={open ? `details-motion ${DETAILS_BOX}` : undefined}
      >
        {children}
      </div>
    </div>
  );
}
