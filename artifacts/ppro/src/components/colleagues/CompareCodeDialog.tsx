import { useQuery } from "@tanstack/react-query";
import { colleagueCheckCode, useSaveColleague, type Colleague } from "@workspace/api-client-react";
import { AlertTriangle, Loader2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface CompareCodeDialogProps {
  colleague: Colleague;
  onClose: () => void;
  onRemove: () => void;
}

/** Shows the code both people compare by phone, to be sure nobody stepped in between. */
export function CompareCodeDialog({ colleague, onClose, onRemove }: CompareCodeDialogProps) {
  const { own_key: ownKey, public_key: theirKey, display_name: name } = colleague;
  const { data: code } = useQuery({
    queryKey: ["check-code", ownKey, theirKey],
    queryFn: () => colleagueCheckCode(ownKey, theirKey!),
    staleTime: Infinity,
  });
  const save = useSaveColleague();
  const [differs, setDiffers] = useState(false);

  const setVerified = (verified: boolean, onSuccess: () => void) =>
    save.mutate({ ...colleague, verified }, { onSuccess });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" />
            Compare codes with {name}
          </DialogTitle>
          <DialogDescription>
            Call {name} on a number you already know. Ask them to open Colleagues and read you the code they see.
          </DialogDescription>
        </DialogHeader>

        <div className="grid min-h-24 place-items-center rounded-lg border border-border bg-muted/40 p-4">
          {code ? (
            <code
              data-testid="check-code"
              className="grid grid-cols-3 gap-x-5 gap-y-2 font-mono text-xl tabular-nums text-foreground"
            >
              {code.split(" ").map((group, i) => (
                <span key={i}>{group}</span>
              ))}
            </code>
          ) : (
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" aria-label="Preparing the code" />
          )}
        </div>

        {differs ? (
          <div
            role="alert"
            className="space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3.5 text-xs"
          >
            <p className="flex items-start gap-2 leading-relaxed">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-destructive" aria-hidden="true" />
              Someone else may have accepted the invite. Do not share with this entry. Both of you should remove it,
              then send a new invite in another way.
            </p>
            <Button type="button" variant="destructive" size="sm" onClick={onRemove}>
              Remove {name}
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={!code || save.isPending}
              onClick={() => setVerified(false, () => setDiffers(true))}
            >
              They are different
            </Button>
            <Button type="button" disabled={!code || save.isPending} onClick={() => setVerified(true, onClose)}>
              The codes match
            </Button>
          </div>
        )}
        {save.isError && (
          <p role="alert" className="text-xs text-destructive">
            This could not be saved. Try again.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
