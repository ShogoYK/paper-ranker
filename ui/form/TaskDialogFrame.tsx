import type { ReactNode } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";

export function TaskDialogFrame({ onDismiss, children }: { onDismiss(): void; children: ReactNode }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onDismiss()}>
      <DialogContent aria-describedby={undefined} showCloseButton={false} className="max-h-[90vh] gap-0 overflow-y-auto rounded-[14px] bg-card px-6 pt-[22px] pb-5 sm:max-w-[560px]">
        {children}
      </DialogContent>
    </Dialog>
  );
}
