import { useListProfiles } from "@workspace/api-client-react";
import { ArrowLeft, Check, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { ShareComposeView } from "@/components/share/ShareComposeView";
import { ShareLinkRow } from "@/components/share/ShareLinkRow";
import { useShareLinks } from "@/components/share/use-share-links";
import { PedigreeSummaryPanel } from "@/components/shared/PedigreeSummaryPanel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { toast } from "@/hooks/use-toast";
import { exportPPRO } from "@/lib/exporters/dataExporters";

export interface ShareModalProps {
  pedigreeId: number;
  pedigreeTitle: string;
  canvasNodes: PedigreeNode[];
  canvasEdges: PedigreeEdge[];
  onClose: () => void;
  backgroundSaveVersion?: (label: string) => Promise<void>;
}

export function ShareModal({
  pedigreeId,
  pedigreeTitle,
  canvasNodes,
  canvasEdges,
  onClose,
  backgroundSaveVersion,
}: ShareModalProps) {
  const { data: profiles } = useListProfiles();
  const { links, add, remove } = useShareLinks(pedigreeId);
  const [isComposing, setIsComposing] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const sender = { key: profiles?.[0]?.public_key ?? "", name: profiles?.[0]?.display_name };
  const hasLinks = Boolean(links?.length);
  const showList = hasLinks && !isComposing;

  const formattedDate = useMemo(
    () => new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
    [],
  );

  const exportFile = (password?: string) => {
    void exportPPRO(pedigreeId, sender.key, pedigreeTitle, password).catch(() =>
      toast({ title: "The file could not be saved", description: "Try again.", variant: "destructive" }),
    );
  };

  const blockCloseWhileBusy = (e: Event) => {
    if (isBusy) e.preventDefault();
  };

  return (
    <Dialog
      open={true}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isBusy) onClose();
      }}
    >
      <DialogContent
        onEscapeKeyDown={blockCloseWhileBusy}
        onPointerDownOutside={blockCloseWhileBusy}
        className="max-w-4xl p-0 gap-0 overflow-hidden flex flex-col md:flex-row h-[min(36rem,calc(100dvh-2rem))]"
      >
        <div className="hidden md:flex">
          <PedigreeSummaryPanel
            title={pedigreeTitle}
            subtitle={`Share session on ${formattedDate}`}
            nodes={canvasNodes}
            edges={canvasEdges}
            footerText="The pedigree is encrypted on this device before it is uploaded. The sharing service cannot read it."
          />
        </div>

        <div className="min-h-0 min-w-0 flex-1 flex flex-col">
          <div className="shrink-0 border-b border-border px-6 py-4 pr-12">
            <DialogTitle>Share pedigree</DialogTitle>
            <DialogDescription className="mt-0.5">
              {showList
                ? "Links to this pedigree that still work."
                : "Create an encrypted link to send to a colleague."}
            </DialogDescription>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 space-y-4">
            {notice && (
              <p
                role="status"
                className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2.5 text-xs"
              >
                <Check className="w-4 h-4 shrink-0 text-primary" aria-hidden="true" />
                {notice}
              </p>
            )}

            {showList && (
              <>
                <ul className="space-y-3" aria-label="Active links">
                  {links?.map((link) => (
                    <ShareLinkRow
                      key={link.token}
                      pedigreeId={pedigreeId}
                      link={link}
                      sender={sender}
                      onRemoved={(token, text) => {
                        remove(token);
                        setNotice(text);
                      }}
                    />
                  ))}
                </ul>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setNotice(null);
                    setIsComposing(true);
                  }}
                >
                  <Plus aria-hidden="true" />
                  Create another link
                </Button>
              </>
            )}

            {links && !showList && (
              <>
                {hasLinks && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="-ml-2"
                    disabled={isBusy}
                    onClick={() => setIsComposing(false)}
                  >
                    <ArrowLeft aria-hidden="true" />
                    Active links ({links.length})
                  </Button>
                )}
                <ShareComposeView
                  pedigreeId={pedigreeId}
                  sender={sender}
                  onBusyChange={setIsBusy}
                  onExportFile={exportFile}
                  // Sharing goes on even if this optional checkpoint fails.
                  onBeforeShare={async () =>
                    backgroundSaveVersion?.("Auto-saved before Link Sharing").catch(() => undefined)
                  }
                  onCreated={(link) => {
                    add(link);
                    setNotice("Link created. Copy it and send it to your colleague.");
                    setIsComposing(false);
                  }}
                />
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
