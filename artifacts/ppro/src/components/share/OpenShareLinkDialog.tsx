import { parseInviteLink, parseShareLink, useOpenShareLink } from "@workspace/api-client-react";
import { Link2 } from "lucide-react";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Opens a share link inside the app. The desktop app needs this: a link locked to
 * a desktop user's key cannot be opened in a web browser.
 */
export function OpenShareLinkDialog({ children }: { children: ReactNode }) {
  const id = useId();
  const [, navigate] = useLocation();
  const prepareLink = useOpenShareLink();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [isInvalid, setIsInvalid] = useState(false);

  // The link can hold its key, so it does not stay in the field after closing.
  const changeOpen = (next: boolean) => {
    setOpen(next);
    setText("");
    setIsInvalid(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const share = parseShareLink(text);
    const link = share ?? parseInviteLink(text);
    if (!link) {
      setIsInvalid(true);
      return;
    }
    prepareLink(link);
    changeOpen(false);
    navigate(`/${share ? "share" : "invite"}/${link.token}`);
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-primary" aria-hidden="true" />
            Open shared link
          </DialogTitle>
          <DialogDescription>Paste the pedigree link or the invite a colleague sent you.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-link`}>Link</Label>
            <Input
              id={`${id}-link`}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setIsInvalid(false);
              }}
              placeholder="https://…/share/…"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={isInvalid}
              aria-describedby={`${id}-hint`}
              className="font-mono text-xs"
            />
            <p
              id={`${id}-hint`}
              role={isInvalid ? "alert" : undefined}
              className={`text-xs leading-relaxed ${isInvalid ? "text-destructive" : "text-muted-foreground"}`}
            >
              {isInvalid
                ? "This is not a complete Pedigree PRO link. Copy the whole link from the message and paste it again."
                : "Paste the whole link, including everything after #."}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => changeOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!text.trim()}>
              Open
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
