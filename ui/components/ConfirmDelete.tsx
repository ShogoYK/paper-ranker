import { ConfirmDialog } from "./ConfirmDialog";

interface ConfirmDeleteProps {
  title: string;
  dependentTitles: string[];
  onCancel(): void;
  onConfirm(): void;
}

export function ConfirmDelete({ title, dependentTitles, onCancel, onConfirm }: ConfirmDeleteProps) {
  return (
    <ConfirmDialog title={<>Excluir “{title}”?</>} confirmLabel="Excluir" onCancel={onCancel} onConfirm={onConfirm}>
      <p>Isso não pode ser desfeito.</p>
      {dependentTitles.length > 0 && <p className="text-foreground">Ela deixa de ser pré-requisito de: {dependentTitles.join(", ")}.</p>}
    </ConfirmDialog>
  );
}
