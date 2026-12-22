import type { ReactNode } from "react";

export function Notice({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-4 rounded-xl border border-destructive bg-card px-4 py-3">
      <p className="min-w-0 wrap-anywhere">{children}</p>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
