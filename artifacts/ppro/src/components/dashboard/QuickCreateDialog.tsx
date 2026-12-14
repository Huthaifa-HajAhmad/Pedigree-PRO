import { useQueryClient } from "@tanstack/react-query";
import type { LocalProfile, Patient } from "@workspace/api-client-react";
import { getProfilePrivateKey, queryKeys, useCreatePedigree } from "@workspace/api-client-react";
import { computeHash, getPublicKeyFromPrivate, signData } from "@workspace/crypto";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatPatientName } from "@/lib/dashboard-utils";

interface QuickCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeProfile: LocalProfile | null;
  patients: Patient[] | undefined;
  onCreated: (id: number, title: string) => void;
}

export function QuickCreateDialog({ open, onOpenChange, activeProfile, patients, onCreated }: QuickCreateDialogProps) {
  const queryClient = useQueryClient();
  const createPedigree = useCreatePedigree();

  const [newTitle, setNewTitle] = useState("");
  const [newPatientId, setNewPatientId] = useState("none");
  const [createError, setCreateError] = useState<string | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);

  const isBusy = isPreparing || createPedigree.isPending;

  useEffect(() => {
    if (!open) {
      setCreateError(null);
      setIsPreparing(false);
    }
  }, [open]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isBusy) return;
    if (!nextOpen) {
      setCreateError(null);
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    const trimmed = newTitle.trim();
    if (!trimmed) {
      setCreateError("Please enter a pedigree title.");
      return;
    }
    setCreateError(null);
    setIsPreparing(true);
    try {
      const canvasData = JSON.stringify({ nodes: [], edges: [] });
      const canvasHash = computeHash(canvasData);
      const privateKey = activeProfile ? await getProfilePrivateKey(activeProfile.id) : null;
      const creatorKey = activeProfile?.public_key ?? (privateKey ? await getPublicKeyFromPrivate(privateKey) : "");
      const creatorSignature = privateKey ? await signData(canvasHash, privateKey) : null;
      const parsedPatientId = newPatientId !== "none" ? Number.parseInt(newPatientId, 10) : Number.NaN;

      createPedigree.mutate(
        {
          title: trimmed,
          patient_id: Number.isFinite(parsedPatientId) ? parsedPatientId : null,
          notes: null,
          canvas_data: canvasData,
          canvas_hash: canvasHash,
          creator_key: creatorKey,
          creator_signature: creatorSignature,
        },
        {
          onSettled: () => {
            setIsPreparing(false);
          },
          onSuccess: (created) => {
            void queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
            setNewTitle("");
            setNewPatientId("none");
            onOpenChange(false);
            onCreated(created.id, created.title);
          },
          onError: (err) => {
            setCreateError(err instanceof Error ? err.message : "Unable to create pedigree.");
          },
        },
      );
    } catch (err) {
      setIsPreparing(false);
      setCreateError(err instanceof Error ? err.message : "Unable to initialize pedigree signature.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md rounded-xl">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">New Pedigree</DialogTitle>
          <DialogDescription className="sr-only">
            Enter a title and optionally link a patient to create a new pedigree chart.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="space-y-1.5">
            <label htmlFor="quick-pedigree-title" className="text-xs font-medium text-foreground">
              Title
            </label>
            <Input
              id="quick-pedigree-title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., BRCA1 Cascade — Family A"
              className="h-9 text-sm"
            />
          </div>

          {patients && patients.length > 0 && (
            <div className="space-y-1.5">
              <label htmlFor="quick-pedigree-patient" className="text-xs font-medium text-foreground">
                Link Patient <span className="text-muted-foreground font-normal">(optional)</span>
              </label>
              <Select value={newPatientId} onValueChange={setNewPatientId}>
                <SelectTrigger id="quick-pedigree-patient" className="h-9 text-sm">
                  <SelectValue placeholder="No linked patient" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No linked patient</SelectItem>
                  {patients.map((pt) => (
                    <SelectItem key={pt.id} value={String(pt.id)}>
                      {formatPatientName(pt)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {createError && (
            <p role="alert" className="text-xs text-destructive">
              {createError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={() => handleOpenChange(false)} disabled={isBusy}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isBusy}>
              {isBusy ? "Creating…" : "Create & Open"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
