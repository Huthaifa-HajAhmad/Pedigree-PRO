// Rotates the database encryption key and tracks whether the user still needs to make a new backup.
import { useState } from "react";
import { rotateEncryptionKey } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

export function useKeyRotation() {
  const { toast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const [backupPending, setBackupPending] = useState(false);

  const rotate = async () => {
    setIsRotating(true);
    try {
      await rotateEncryptionKey();
      toast({ title: "Key Rotated", description: "Database re-encrypted with a fresh encryption key." });
      setConfirmOpen(false);
      setBackupPending(true);
    } catch (e) {
      toast({
        title: "Key Rotation Failed",
        description: e instanceof Error ? e.message : "Failed to rotate database encryption key.",
        variant: "destructive",
      });
    } finally {
      setIsRotating(false);
    }
  };

  return {
    confirmOpen,
    setConfirmOpen,
    isRotating,
    backupPending,
    clearBackupPending: () => setBackupPending(false),
    rotate,
  };
}
