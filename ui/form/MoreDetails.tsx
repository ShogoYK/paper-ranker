import { useId, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

interface MoreDetailsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  summary: string;
  children: ReactNode;
}

export function MoreDetails({ open, onOpenChange, summary, children }: MoreDetailsProps) {
  const regionId = useId();
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={regionId}
        className="flex items-center gap-2 self-start rounded-sm text-sm font-semibold"
        onClick={() => onOpenChange(!open)}
      >
        <ChevronRight aria-hidden className={`size-4 shrink-0 transition-transform ${open ? "rotate-90" : ""}`} />
        <span>
          {summary ? "Mais detalhes · " : "Mais detalhes"}
          {summary && <span className="font-normal text-muted-foreground">{summary}</span>}
        </span>
      </button>
      <div id={regionId} hidden={!open} className={open ? "details-motion grid grid-cols-1 gap-4 rounded-lg bg-background p-4 sm:grid-cols-2" : undefined}>
        {children}
      </div>
    </div>
  );
}
