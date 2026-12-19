import { useListColleagues, type Colleague } from "@workspace/api-client-react";
import { useId } from "react";
import { Link } from "wouter";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";

/** The two choices that are not a saved colleague. A colleague is chosen by id. */
export const ANYONE = "";
export const PASTED_KEY = "key";

interface RecipientFieldProps {
  choice: string;
  onChoiceChange: (choice: string) => void;
  pastedKey: string;
  onPastedKeyChange: (key: string) => void;
  error: string | null;
}

function describeChoice(choice: string, colleague: Colleague | undefined): string {
  if (colleague?.verified) return `Only ${colleague.display_name} can open the link, even if it is forwarded.`;
  if (colleague) {
    return `Only the person you connected with as ${colleague.display_name} can open the link. You have not compared codes yet, so you cannot be sure who that is.`;
  }
  return choice === PASTED_KEY
    ? "Only the person who owns this key can open the link."
    : "Anyone who has the link can open it.";
}

/** Chooses who can open a link: anyone, a saved colleague, or the owner of a pasted key. */
export function RecipientField(props: RecipientFieldProps) {
  const { choice, onChoiceChange, pastedKey, onPastedKeyChange, error } = props;
  const id = useId();
  const { data } = useListColleagues();
  const colleagues = data?.filter((colleague) => colleague.public_key) ?? [];
  const chosen = colleagues.find((colleague) => String(colleague.id) === choice);

  return (
    <div className="space-y-1.5">
      <Label htmlFor={`${id}-who`} className="text-xs">
        Who can open the link
      </Label>
      <SelectField
        id={`${id}-who`}
        value={choice}
        onValueChange={onChoiceChange}
        options={[
          { value: ANYONE, label: "Anyone with the link" },
          ...colleagues.map((colleague) => ({ value: String(colleague.id), label: colleague.display_name })),
          { value: PASTED_KEY, label: "Someone whose key I have" },
        ]}
      />
      {choice === PASTED_KEY && (
        <Input
          value={pastedKey}
          onChange={(e) => onPastedKeyChange(e.target.value)}
          placeholder="Paste your colleague's key…"
          autoComplete="off"
          aria-label="Recipient's sharing key"
          aria-invalid={Boolean(error)}
          aria-describedby={`${id}-hint`}
          className="font-mono text-xs"
        />
      )}
      <p
        id={`${id}-hint`}
        role={error ? "alert" : undefined}
        className={`text-[11px] leading-relaxed ${error ? "text-destructive" : "text-muted-foreground"}`}
      >
        {error ?? describeChoice(choice, chosen)}
        {!error && colleagues.length === 0 && choice === ANYONE && (
          <>
            {" "}
            <Link href="/colleagues" className="font-medium text-primary hover:underline">
              Add a colleague
            </Link>{" "}
            to send links only they can open.
          </>
        )}
      </p>
    </div>
  );
}
