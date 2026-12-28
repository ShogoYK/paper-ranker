import { createContext, useContext, useState, type ReactNode } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";

interface DismissHold {
  held: boolean;
  setHeld(held: boolean): void;
}

const DismissHoldContext = createContext<DismissHold | null>(null);

export function useDismissHold(): DismissHold {
  const hold = useContext(DismissHoldContext);
  if (!hold) throw new Error("useDismissHold precisa estar dentro de TaskDialogFrame");
  return hold;
}

export function TaskDialogFrame({ onDismiss, children }: { onDismiss(): void; children: ReactNode }) {
  const [held, setHeld] = useState(false);
  return (
    <Dialog open onOpenChange={(open) => !open && !held && onDismiss()}>
      <DialogContent aria-describedby={undefined} showCloseButton={false} className="max-h-[90vh] gap-0 overflow-y-auto rounded-[14px] bg-card px-6 pt-[22px] pb-5 sm:max-w-[560px]">
        <DismissHoldContext.Provider value={{ held, setHeld }}>{children}</DismissHoldContext.Provider>
      </DialogContent>
    </Dialog>
  );
}
