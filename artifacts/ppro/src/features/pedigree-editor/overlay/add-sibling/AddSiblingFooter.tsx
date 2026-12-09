import { DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

/** Bottom row of the dialog: Cancel, and the button that adds the staged siblings. */
export function AddSiblingFooter({
  count, onCancel, onConfirm,
}: {
  count: number;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <DialogFooter className="px-5 py-4 border-t border-border/60 flex items-center justify-end gap-2 bg-muted/10 shrink-0">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onCancel}
      >
        Cancel
      </Button>
      <Button
        type="button"
        size="sm"
        onClick={onConfirm}
        disabled={count === 0}
      >
        Add {count} Sibling{count > 1 ? "s" : ""}
      </Button>
    </DialogFooter>
  );
}
