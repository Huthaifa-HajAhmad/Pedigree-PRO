// Copies text to the clipboard. On success, `copied` is true for two seconds so a button can
// show a check mark. On failure, a message tells the person to copy the text by hand.
// The desktop app runs in a secure web view, so the same clipboard call works in both builds.
import { useState } from "react";
import { toast } from "@/hooks/use-toast";

const COPIED_MESSAGE_MS = 2000;

export function useCopyFeedback(): { copied: boolean; copy: (text: string) => Promise<void> } {
  const [copied, setCopied] = useState(false);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      toast({
        title: "Couldn't copy",
        description: "The clipboard isn't available here. Select the text and copy it by hand.",
        variant: "destructive",
      });
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), COPIED_MESSAGE_MS);
  };

  return { copied, copy };
}
