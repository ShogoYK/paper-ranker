import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SectionLabel } from "./SectionLabel";

export function Panel({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cn("flex min-w-0 flex-col gap-1.5 rounded-xl border bg-card px-4 py-3.5", className)}>
      <SectionLabel id={headingId}>{title}</SectionLabel>
      {children}
    </section>
  );
}
