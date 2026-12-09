// Static explainer under a ready share link: what the relay sees, and what each action does.
import { Info } from "lucide-react";

export function ShareActionsGuide() {
  return (
    <div className="p-3 rounded-lg border border-teal-500/20 bg-teal-500/5 text-slate-600 dark:text-slate-300 text-[10px] leading-relaxed font-sans">
      <div className="font-semibold text-teal-600 dark:text-teal-400 mb-1.5 flex items-center gap-1.5">
        <Info className="w-3.5 h-3.5 shrink-0" />
        <span>Share Actions Guide & Privacy</span>
      </div>
      <ul className="space-y-1.5 list-disc pl-3">
        <li>
          <strong>Zero-Knowledge Relay:</strong> The relay server only sees end-to-end encrypted ciphertext. It never possesses private keys and cannot view clinical data.
        </li>
        <li>
          <strong>Email:</strong> Automatically composes an email draft in your local system mail client.
        </li>
        <li>
          <strong>Preview:</strong> Open the share URL in a new tab to verify what the recipient will see.
        </li>
        <li>
          <strong>Revoke:</strong> Instantly deletes the encrypted payload from the relay service, invalidating the sharing link immediately.
        </li>
      </ul>
    </div>
  );
}
