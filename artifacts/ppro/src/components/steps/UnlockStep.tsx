import { Loader2, Lock } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface UnlockStepProps {
  filename: string;
  /** Rejects with a message for the user when the file stays locked. */
  onUnlock: (password: string) => Promise<void>;
  onBack: () => void;
}

/** Asks for the password of a protected .ppro file. */
export function UnlockStep({ filename, onUnlock, onBack }: UnlockStepProps) {
  const id = useId();
  const [password, setPassword] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setIsBusy(true);
    void onUnlock(password)
      .catch((err: Error) => setProblem(err.message))
      .finally(() => setIsBusy(false));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Lock className="w-4 h-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 break-words">{filename} is protected with a password.</span>
      </p>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-password`}>Password</Label>
        <Input
          id={`${id}-password`}
          type="password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setProblem(null);
          }}
          autoComplete="off"
          aria-invalid={Boolean(problem)}
          aria-describedby={`${id}-hint`}
        />
        <p
          id={`${id}-hint`}
          role={problem ? "alert" : undefined}
          className={`text-xs leading-relaxed ${problem ? "text-destructive" : "text-muted-foreground"}`}
        >
          {problem ?? "Ask the person who sent you the file."}
        </p>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" size="sm" onClick={onBack}>
          Back
        </Button>
        <Button type="submit" size="sm" disabled={!password || isBusy}>
          {isBusy && <Loader2 className="animate-spin" aria-hidden="true" />}
          Unlock
        </Button>
      </DialogFooter>
    </form>
  );
}
