import { useState } from "react";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import type { OpenConfirm } from "@/features/pedigree-editor/toolbar/ribbon-types";

interface ConfirmProps {
  title: string;
  message: string;
  onConfirm: () => void;
  confirmLabel?: string;
}

/** Owns the state of the one confirmation dialog shared by the ribbon groups. */
export function useRibbonConfirm() {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmProps, setConfirmProps] = useState<ConfirmProps | null>(null);

  const openConfirm: OpenConfirm = (title, message, onConfirm, confirmLabel) => {
    setConfirmProps({ title, message, onConfirm, confirmLabel });
    setConfirmOpen(true);
  };

  return { confirmOpen, setConfirmOpen, confirmProps, openConfirm };
}

export function RibbonConfirmDialog({
  confirmOpen, confirmProps, setConfirmOpen,
}: {
  confirmOpen: boolean;
  confirmProps: ConfirmProps | null;
  setConfirmOpen: (open: boolean) => void;
}) {
  if (!confirmProps) return null;
  return (
    <ConfirmDialog
      open={confirmOpen}
      title={confirmProps.title}
      message={confirmProps.message}
      variant="destructive"
      confirmLabel={confirmProps.confirmLabel ?? "Replace"}
      onConfirm={() => { setConfirmOpen(false); confirmProps.onConfirm(); }}
      onCancel={() => setConfirmOpen(false)}
    />
  );
}
