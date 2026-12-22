import { useId } from "react";
import { cn } from "@/lib/utils";
import { FieldMark } from "./FieldMark";

export type SegmentChoice = { value: string; label: string; meaning?: string; shown?: string };

type SegmentedChoiceProps = {
  legend: string;
  name: string;
  choices: readonly SegmentChoice[];
  value: string;
  required?: boolean;
  error?: string;
  onChange: (value: string) => void;
};

const accessibleNameOf = (choice: SegmentChoice) => (choice.meaning ? `${choice.label} · ${choice.meaning}` : choice.label);

export function SegmentedChoice({ legend, name, choices, value, required = false, error, onChange }: SegmentedChoiceProps) {
  const errorId = useId();
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5" aria-describedby={error ? errorId : undefined}>
      <legend className="mb-1.5 text-sm font-semibold">
        {legend}
        {required && (
          <>
            {" "}
            <FieldMark kind="required" />
          </>
        )}
      </legend>
      <div className="inline-flex max-w-full rounded-md border">
        {choices.map((choice) => (
          <label
            key={choice.value}
            className={cn(
              "flex min-w-10 flex-1 cursor-pointer flex-col items-center justify-center border-l px-3 py-1.5 text-center text-sm first:rounded-l-md first:border-l-0 last:rounded-r-md hover:bg-muted has-checked:bg-primary has-checked:text-primary-foreground",
              "has-focus-visible:outline-2 has-focus-visible:relative has-focus-visible:z-10 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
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
            />
            <span aria-hidden="true">{choice.shown ?? choice.label}</span>
            {choice.meaning && (
              <span aria-hidden="true" className="text-xs">
                {choice.meaning}
              </span>
            )}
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
