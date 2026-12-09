import { useState } from "react";
import { toast } from "@/hooks/use-toast";

/** Copies the error log to the clipboard and shows "Copied!" briefly afterwards. */
export function useErrorCopy(errorLog: string) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(errorLog);
      setCopied(true);
      toast({
        title: "Copied to clipboard",
        description: "Error log copied for debugging.",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({
        title: "Failed to copy",
        description: "Could not copy to clipboard.",
        variant: "destructive",
      });
    }
  };

  return { copied, handleCopy };
}
