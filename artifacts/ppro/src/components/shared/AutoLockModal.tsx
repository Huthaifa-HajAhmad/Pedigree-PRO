import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Lock, ShieldCheck } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";

interface AutoLockModalProps {
  isOpen: boolean;
  onUnlock: () => void;
}

/**
 * AutoLockModal — Workstation Privacy Screen
 *
 * Renders inside a Radix DialogPortal (document.body) so it never deadlocks
 * with open dialogs inside `#root`, traps keyboard focus on Resume Session,
 * restores previous focus on unlock, and obscures clinical records on inactivity.
 */
export function AutoLockModal({ isOpen, onUnlock }: AutoLockModalProps) {
  const previousFocusRef = useRef<HTMLElement | null>(null);

  return (
    <DialogPrimitive.Root open={isOpen} modal>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[99998] bg-background" />
        <DialogPrimitive.Content
          role="alertdialog"
          onOpenAutoFocus={() => {
            if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
              previousFocusRef.current = document.activeElement;
            }
          }}
          onCloseAutoFocus={(event) => {
            const target = previousFocusRef.current;
            previousFocusRef.current = null;
            if (target && target.isConnected && target !== document.body) {
              event.preventDefault();
              target.focus();
            }
          }}
          onEscapeKeyDown={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          className="fixed left-[50%] top-[50%] z-[99999] w-[calc(100vw-2rem)] max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto translate-x-[-50%] translate-y-[-50%] rounded-xl border border-border bg-card p-6 text-card-foreground shadow-md focus:outline-none"
        >
          <div className="flex flex-col gap-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="space-y-1 min-w-0">
                <DialogPrimitive.Title className="text-base font-semibold tracking-tight text-foreground">
                  Workstation locked
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-xs text-muted-foreground leading-relaxed">
                  Clinical records and pedigree charts are obscured after inactivity to protect patient privacy.
                </DialogPrimitive.Description>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
              <ShieldCheck className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              <span>Local session preserved and encrypted</span>
            </div>

            <Button type="button" onClick={onUnlock} className="w-full">
              Resume session
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
