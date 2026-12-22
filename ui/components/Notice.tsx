import type { ReactNode } from "react";

export function Notice({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-4 rounded-xl border border-destructive bg-card px-4 py-3">
      <p>{children}</p>
      {action}
    </div>
  );
}
