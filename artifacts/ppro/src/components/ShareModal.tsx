// The share dialog for a pedigree: a summary on the left, and the make, copy, email, preview or revoke options on the right.
import { useMemo } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { PedigreeSummaryPanel } from "@/components/shared/PedigreeSummaryPanel";
import { ShareOptionsPane } from "@/components/share/ShareOptionsPane";
import { useShareController } from "@/components/share/useShareController";
import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

interface ShareModalProps {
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
  const share = useShareController(pedigreeId, backgroundSaveVersion);
  const formattedDate = useMemo(() => new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }), []);

  return (
    <Dialog open={true} onOpenChange={() => onClose()}>
      <DialogContent className="border border-slate-200 dark:border-slate-800 max-w-5xl p-0 gap-0 overflow-hidden bg-background/95 backdrop-blur-lg shadow-2xl flex flex-col md:flex-row h-[80vh] md:h-[580px] max-h-[90vh]">

        {/* Left Side: Summary Card */}
        <PedigreeSummaryPanel
          title={pedigreeTitle}
          subtitle={`Share session on ${formattedDate}`}
          nodes={canvasNodes}
          edges={canvasEdges}
          footerText="Sharing connections are established locally. Zero-knowledge relays keep your clinical records strictly confidential."
        />

        {/* Right Side: Options and Actions */}
        <ShareOptionsPane share={share} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}
