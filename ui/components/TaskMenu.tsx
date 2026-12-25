import { useRef } from "react";
import { Ellipsis } from "lucide-react";
import type { RankedTask } from "@/api/types";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useDialogs } from "@/dialogs/DialogsProvider";
import { useLibrary } from "@/library/LibraryProvider";

export function TaskMenu({ ranked, size = "sm" }: { ranked: RankedTask; size?: "default" | "sm" }) {
  const library = useLibrary();
  const dialogs = useDialogs();
  const { id, title } = ranked.task;
  const label = `Mais ações para “${title}”`;
  const dismissedByPointer = useRef(false);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size={size === "default" ? "icon" : "icon-sm"} aria-label={label} title={label} disabled={library.busy}>
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        onPointerDownOutside={() => (dismissedByPointer.current = true)}
        onCloseAutoFocus={(event) => {
          if (dismissedByPointer.current) event.preventDefault();
          dismissedByPointer.current = false;
        }}
      >
        <DropdownMenuItem onSelect={() => dialogs.edit(id)}>Editar</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => dialogs.confirmDelete(id)}>Excluir</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
