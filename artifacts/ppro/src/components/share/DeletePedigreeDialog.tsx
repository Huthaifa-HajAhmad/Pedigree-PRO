import { useMutation } from "@tanstack/react-query";
import { useDeletePedigree, useListProfiles, useRevokeShareLink } from "@workspace/api-client-react";
import { AlertTriangle } from "lucide-react";
import { useState } from "react";
import { isSelfContained, loadShareLinks, removeShareLink } from "./share-storage";
import { useShareLinks } from "./use-share-links";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

interface DeletePedigreeDialogProps {
  pedigree: { id: number; title: string };
  onClose: () => void;
  onDeleted: (id: number) => void;
}

/** Asks before a pedigree is deleted. Its share links stop working too, unless the sender keeps them. */
export function DeletePedigreeDialog({ pedigree, onClose, onDeleted }: DeletePedigreeDialogProps) {
  const { data: profiles } = useListProfiles();
  const { links, remove } = useShareLinks(pedigree.id);
  const revoke = useRevokeShareLink();
  const deletePedigree = useDeletePedigree();
  const [keepLinks, setKeepLinks] = useState(false);

  const revokeLinks = async () => {
    // Read again: Delete can be clicked before the list on screen has loaded.
    const active = (await loadShareLinks(pedigree.id)).filter((link) => !isSelfContained(link));
    for (const { token, revokeToken, recipientKey } of active) {
      const senderKey = profiles?.[0]?.public_key ?? "";
      await revoke.mutateAsync({ pedigreeId: pedigree.id, token, revokeToken, recipientKey, senderKey });
      remove(token);
    }
  };

  const removal = useMutation({
    mutationFn: async () => {
      // Links go first. Once the pedigree is gone, nothing in the app could revoke them.
      if (!keepLinks) await revokeLinks();
      const remaining = await loadShareLinks(pedigree.id);
      await deletePedigree.mutateAsync(pedigree.id);
      remaining.forEach((link) => removeShareLink(pedigree.id, link.token));
    },
    onSuccess: () => onDeleted(pedigree.id),
  });

  const revocable = links?.filter((link) => !isSelfContained(link)).length ?? 0;
  const permanent = (links?.length ?? 0) - revocable;

  return (
    <ConfirmDialog
      open
      title="Delete pedigree"
      message={`Delete "${pedigree.title}"? This cannot be undone.`}
      variant="destructive"
      confirmLabel="Delete"
      isPending={removal.isPending}
      onConfirm={() => removal.mutate()}
      onCancel={onClose}
    >
      {revocable > 0 && (
        <KeepLinksChoice
          count={revocable}
          checked={keepLinks}
          disabled={removal.isPending}
          onChange={(keep) => {
            setKeepLinks(keep);
            revoke.reset();
            removal.reset();
          }}
        />
      )}
      {permanent > 0 && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {permanent === 1 ? "1 older link holds its" : `${permanent} older links hold their`} own copy of the pedigree
          and cannot be turned off.
        </p>
      )}
      {removal.isError && (
        <p className="flex items-start gap-1.5 text-xs text-destructive" role="alert">
          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            {revoke.isError
              ? `A share link could not be turned off, so the pedigree was not deleted. ${removal.error.message}`
              : "The pedigree could not be deleted. Try again."}
          </span>
        </p>
      )}
    </ConfirmDialog>
  );
}

interface KeepLinksChoiceProps {
  count: number;
  checked: boolean;
  disabled: boolean;
  onChange: (keep: boolean) => void;
}

function KeepLinksChoice({ count, checked, disabled, onChange }: KeepLinksChoiceProps) {
  const one = count === 1;
  return (
    <div className="space-y-3 rounded-lg border border-border bg-muted/50 p-3.5 text-xs">
      <p className="leading-relaxed">
        {one ? "1 share link still works." : `${count} share links still work.`} Deleting the pedigree also turns{" "}
        {one ? "it" : "them"} off. Copies that colleagues have already saved are not removed.
      </p>
      <label className="flex items-start gap-2.5 cursor-pointer">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 w-4 h-4 rounded border-border accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        />
        <span className="space-y-0.5">
          <span className="block font-medium text-foreground">
            {one ? "Keep the link working" : "Keep the links working"}
          </span>
          <span className="block text-[11px] leading-relaxed text-muted-foreground">
            {one ? "It opens until it expires" : "They open until they expire"}, and you can no longer revoke{" "}
            {one ? "it" : "them"}.
          </span>
        </span>
      </label>
    </div>
  );
}
