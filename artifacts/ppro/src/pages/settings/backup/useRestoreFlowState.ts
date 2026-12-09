// Dialog state for a restore: which dialog is open, the picked backup, and the passphrase typed for it.
import { useState } from "react";

export function useRestoreFlowState() {
  const [passphraseModalOpen, setPassphraseModalOpen] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const [pendingData, setPendingData] = useState<string | null>(null);
  const [pendingDesktopPath, setPendingDesktopPath] = useState<string | null>(null);

  const openDesktopConfirm = (path: string) => {
    setPendingDesktopPath(path);
    setConfirmModalOpen(true);
  };

  // An encrypted browser backup asks for its passphrase first; a plain one goes straight to confirmation.
  const openBrowserBackup = (content: string, encrypted: boolean) => {
    setPendingData(content);
    if (encrypted) {
      setPassphrase("");
      setPassphraseModalOpen(true);
    } else {
      setConfirmModalOpen(true);
    }
  };

  const closePassphraseModal = () => {
    setPassphraseModalOpen(false);
    setPendingData(null);
  };

  const closeConfirmModal = () => {
    setConfirmModalOpen(false);
    setPendingData(null);
    setPendingDesktopPath(null);
  };

  return {
    passphraseModalOpen, setPassphraseModalOpen, confirmModalOpen, setConfirmModalOpen,
    passphrase, setPassphrase, pendingData, setPendingData, pendingDesktopPath, setPendingDesktopPath,
    openDesktopConfirm, openBrowserBackup, closePassphraseModal, closeConfirmModal,
  };
}
