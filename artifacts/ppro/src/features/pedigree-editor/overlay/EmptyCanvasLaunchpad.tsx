import { ArrowRight, ClipboardList, LayoutTemplate, Wand2 } from "lucide-react";
import { useEffect, useId, useState } from "react";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { HelpCenterDialog } from "@/features/pedigree-editor/toolbar/groups/help/HelpCenterDialog";
import { PedigreeWizardDialog } from "@/features/pedigree-editor/toolbar/groups/PedigreeWizardDialog";

interface EmptyCanvasLaunchpadProps {
  onStartInterview: () => void;
  onOpenTemplates: () => void;
  updateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
  runAutoLayout: (respectPinned: boolean, isManual?: boolean, selectedOnly?: boolean) => void;
}

const NO_NODES: never[] = [];

/**
 * When the launchpad unmounts because the first person was added (often from a
 * dialog it opened), the element that had focus is gone and focus falls to
 * <body>. Hand it to the canvas instead so keyboard users keep their place.
 * The temporary tabindex is removed on blur so mouse clicks keep their behaviour.
 */
function focusCanvasIfStranded() {
  const active = document.activeElement;
  if (active && active !== document.body) return;
  const canvas = document.querySelector<SVGSVGElement>("svg[data-pedigree-canvas]");
  if (!canvas) return;
  if (!canvas.hasAttribute("tabindex")) {
    canvas.setAttribute("tabindex", "-1");
    canvas.addEventListener("blur", () => canvas.removeAttribute("tabindex"), { once: true });
  }
  canvas.focus({ preventScroll: true });
}

function Key({ children }: { children: string }) {
  return (
    <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded border border-border bg-muted px-1.5 font-mono text-xs font-medium text-foreground">
      {children}
    </kbd>
  );
}

/**
 * First-run guidance that lives inside the empty canvas instead of a modal.
 * The canvas and ribbon stay fully usable around it, and it disappears as soon as
 * the first person exists, so it never needs a "seen" flag.
 */
export function EmptyCanvasLaunchpad({
  onStartInterview,
  onOpenTemplates,
  updateCanvas,
  runAutoLayout,
}: EmptyCanvasLaunchpadProps) {
  const headingId = useId();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(
    () => () => {
      // Wait for any dialog focus-restore attempt to finish first.
      requestAnimationFrame(() => setTimeout(focusCanvasIfStranded, 0));
    },
    [],
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4">
      <section
        aria-labelledby={headingId}
        // The delayed fade hides the single frame where an existing pedigree is
        // still empty before its saved canvas hydrates.
        style={{ animationDelay: "120ms", animationFillMode: "backwards" }}
        className="pointer-events-auto w-full max-w-[34rem] rounded-xl border border-border bg-card p-6 shadow-[0_18px_40px_-24px_rgba(15,23,42,0.35)] animate-in fade-in slide-in-from-bottom-2 duration-300 sm:p-7"
      >
        <h2 id={headingId} className="text-lg font-semibold tracking-tight text-foreground">
          Start this pedigree
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose how you&rsquo;ll build it. Everything stays editable.
        </p>

        <button
          type="button"
          data-testid="button-start-family-interview"
          onClick={onStartInterview}
          className="group mt-5 flex w-full items-center gap-4 rounded-lg bg-action p-4 text-left text-action-foreground surface-action transition-colors hover:bg-action-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary-foreground/15">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">Interview the family</span>
            <span className="mt-0.5 block text-sm text-primary-foreground">
              Ask in conversation order. Relatives are drawn as you answer.
            </span>
          </span>
          <ArrowRight
            className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </button>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setWizardOpen(true)}
            className="flex min-h-[44px] items-start gap-3 rounded-lg border border-border p-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Wand2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <span className="block text-sm font-medium text-foreground">Quick-build wizard</span>
              <span className="block text-xs leading-snug text-muted-foreground">
                Enter family counts, get a structured draft
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenTemplates}
            className="flex min-h-[44px] items-start gap-3 rounded-lg border border-border p-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <LayoutTemplate className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <span className="block text-sm font-medium text-foreground">Start from a template</span>
              <span className="block text-xs leading-snug text-muted-foreground">Common inheritance patterns</span>
            </span>
          </button>
        </div>

        <div className="mt-5 border-t border-border pt-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-foreground">Or draw by hand</span>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="min-h-[44px] rounded px-1 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              All shortcuts
            </button>
          </div>
          <dl data-testid="launchpad-keys" className="mt-2.5 space-y-2 text-sm text-muted-foreground">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <dt className="sr-only">Add a person</dt>
              <dd className="flex items-center gap-1.5">
                <Key>M</Key>
                <Key>F</Key>
                <Key>U</Key>
                <span className="ml-1">add a male, female or unknown person</span>
              </dd>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <dt className="whitespace-nowrap">With one selected</dt>
              <dd className="flex items-center gap-1.5 whitespace-nowrap">
                <Key>R</Key> partner
              </dd>
              <dd className="flex items-center gap-1.5 whitespace-nowrap">
                <Key>B</Key> sibling
              </dd>
              <dd className="flex items-center gap-1.5 whitespace-nowrap">
                <Key>C</Key> child
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {wizardOpen && (
        <PedigreeWizardDialog
          open={wizardOpen}
          onClose={() => setWizardOpen(false)}
          updateCanvas={updateCanvas}
          canvasNodes={NO_NODES}
          runAutoLayout={runAutoLayout}
        />
      )}
      <HelpCenterDialog open={helpOpen} onOpenChange={setHelpOpen} initialTab="shortcuts" />
    </div>
  );
}
