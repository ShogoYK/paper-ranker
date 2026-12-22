import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Panel({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cn("flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-4", className)}>
      <h2 id={headingId} className="text-sm font-semibold text-muted-foreground">
        {title}
      </h2>
      {children}
    </section>
  );
}
