import { ConfirmDialog } from "./ConfirmDialog";

interface ConfirmDeleteProps {
  title: string;
  affectedTitles: string[];
  onCancel(): void;
  onConfirm(): void;
}

export function ConfirmDelete({ title, affectedTitles, onCancel, onConfirm }: ConfirmDeleteProps) {
  return (
    <ConfirmDialog title={<>Excluir “{title}”?</>} confirmLabel="Excluir" onCancel={onCancel} onConfirm={onConfirm}>
      <p>Isso não pode ser desfeito.</p>
      {affectedTitles.length > 0 && <p className="text-foreground">Ela deixa de ser pré-requisito de: {affectedTitles.join(", ")}.</p>}
    </ConfirmDialog>
  );
}
