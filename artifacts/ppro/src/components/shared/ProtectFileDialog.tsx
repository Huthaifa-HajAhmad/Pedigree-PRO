import { Lock } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MIN_PASSWORD_LENGTH, normalizePassword } from "@/lib/ppro-password";

interface ProtectFileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (password: string) => void;
}

function findProblem(password: string, repeated: string): string | null {
  if (normalizePassword(password).length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters. Four unrelated words work well.`;
  }
  return normalizePassword(password) === normalizePassword(repeated) ? null : "The two passwords are not the same.";
}

/** Asks for the password that locks a .ppro file. */
export function ProtectFileDialog({ open, onOpenChange, onSave }: ProtectFileDialogProps) {
  const id = useId();
  const [password, setPassword] = useState("");
  const [repeated, setRepeated] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const changeOpen = (next: boolean) => {
    setPassword("");
    setRepeated("");
    setProblem(null);
    onOpenChange(next);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found = findProblem(password, repeated);
    setProblem(found);
    if (found) return;
    onSave(password);
    changeOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-primary" aria-hidden="true" />
            Protect the file with a password
          </DialogTitle>
          <DialogDescription>
            Only someone with the password can open the file. Send the password another way, for example by phone.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {[
            { key: "password", label: "Password", value: password, change: setPassword },
            { key: "repeat", label: "Repeat the password", value: repeated, change: setRepeated },
          ].map((field) => (
            <div key={field.key} className="space-y-1.5">
              <Label htmlFor={`${id}-${field.key}`}>{field.label}</Label>
              <Input
                id={`${id}-${field.key}`}
                type="password"
                value={field.value}
                onChange={(e) => {
                  field.change(e.target.value);
                  setProblem(null);
                }}
                autoComplete="new-password"
                aria-invalid={Boolean(problem)}
                aria-describedby={`${id}-hint`}
              />
            </div>
          ))}
          <p
            id={`${id}-hint`}
            role={problem ? "alert" : undefined}
            className={`text-xs leading-relaxed ${problem ? "text-destructive" : "text-muted-foreground"}`}
          >
            {problem ??
              "Nobody can recover a forgotten password. The file includes earlier versions, and its name still shows the pedigree's title."}
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => changeOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!password}>
              Save file
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
