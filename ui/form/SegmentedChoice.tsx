import { useId } from "react";
import { cn } from "@/lib/utils";
import { FieldMark } from "./FieldMark";

export type SegmentChoice = { value: string; label: string; meaning?: string };

type SegmentedChoiceProps = {
  legend: string;
  name: string;
  choices: readonly SegmentChoice[];
  value: string;
  required?: boolean;
  deselectable?: boolean;
  hideLegend?: boolean;
  error?: string;
  onChange: (value: string) => void;
};

const accessibleNameOf = (choice: SegmentChoice) => (choice.meaning ? `${choice.label} · ${choice.meaning}` : choice.label);

const SPACE = " ";

export function SegmentedChoice({ legend, name, choices, value, required = false, deselectable = false, hideLegend = false, error, onChange }: SegmentedChoiceProps) {
  const errorId = useId();
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5" aria-describedby={error ? errorId : undefined}>
      <legend className={hideLegend ? "sr-only" : "mb-1.5 text-[13px] font-semibold"}>
        {legend}
        {required && (
          <>
            {" "}
            <FieldMark kind="required" />
          </>
        )}
      </legend>
      <div className="grid auto-cols-fr grid-flow-col rounded-lg border bg-background">
        {choices.map((choice) => (
          <label
            key={choice.value}
            className={cn(
              "flex cursor-pointer items-center justify-center border-l py-[7px] text-[13px] font-semibold first:rounded-l-[7px] first:border-l-0 last:rounded-r-[7px] hover:bg-muted has-checked:bg-foreground has-checked:text-card",
              "has-focus-visible:relative has-focus-visible:z-10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
            )}
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={choice.value}
              required={required}
              aria-label={accessibleNameOf(choice)}
              checked={value === choice.value}
              onChange={() => onChange(choice.value)}
              onClick={() => {
                if (deselectable && value === choice.value) onChange("");
              }}
              onKeyDown={(event) => {
                if (event.key !== SPACE || !deselectable || value !== choice.value) return;
                event.preventDefault();
                onChange("");
              }}
            />
            <span aria-hidden="true">{choice.label}</span>
          </label>
        ))}
      </div>
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
