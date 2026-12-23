export function FieldMark({ kind, hint }: { kind: "required" | "optional"; hint?: string }) {
  if (kind === "required") {
    return (
      <span aria-hidden="true" className="text-destructive">
        *
      </span>
    );
  }
  return <span className="text-xs font-normal text-muted-foreground">{hint ? `opcional · ${hint}` : "opcional"}</span>;
}
