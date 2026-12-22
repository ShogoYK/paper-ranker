export function FieldMark({ kind }: { kind: "required" | "optional" }) {
  if (kind === "required") {
    return (
      <span aria-hidden="true" className="text-destructive">
        *
      </span>
    );
  }
  return <span className="text-xs font-normal text-muted-foreground">opcional</span>;
}
