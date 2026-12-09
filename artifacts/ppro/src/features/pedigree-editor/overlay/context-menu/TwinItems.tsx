import { GitBranch } from "lucide-react";
import { MenuGroupLabel, MenuSeparator } from "./MenuParts";
import { ICON_CLS, MENU_BTN } from "./menu-classes";
import { twinSiblingIds } from "./twin-siblings";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** The "Twins" group. Shown when this node and other selected nodes are siblings. */
export function TwinItems({
  ctxNode,
  canvasEdges,
  selectedIds,
  onMarkAsTwins,
  onUnmarkTwins,
  onClose,
}: {
  ctxNode: PedigreeNode;
  canvasEdges: PedigreeEdge[];
  selectedIds?: Set<string>;
  onMarkAsTwins?: (nodeIds: string[], twinType: "m" | "d") => void;
  onUnmarkTwins?: (nodeIds: string[]) => void;
  onClose: () => void;
}) {
  if (!selectedIds || !onMarkAsTwins || !onUnmarkTwins) return null;
  const allSibs = twinSiblingIds(ctxNode.id, selectedIds, canvasEdges);
  if (!allSibs) return null;
  const existingTwinMarking = canvasEdges.some((e) => e.type === "parent-child" && e.twinGroup && allSibs.includes(e.targetId));

  return (
    <>
      <MenuSeparator />
      <MenuGroupLabel label="Twins" />
      {existingTwinMarking ? (
        <button type="button" role="menuitem" className={MENU_BTN} onClick={() => { onUnmarkTwins(allSibs); onClose(); }}>
          <GitBranch className={ICON_CLS} /> Remove twin marking
        </button>
      ) : (
        <>
          <button type="button" role="menuitem" className={MENU_BTN} onClick={() => { onMarkAsTwins(allSibs, "m"); onClose(); }}>
            <GitBranch className={ICON_CLS} /> Mark as Identical twins
          </button>
          <button type="button" role="menuitem" className={MENU_BTN} onClick={() => { onMarkAsTwins(allSibs, "d"); onClose(); }}>
            <GitBranch className={ICON_CLS} /> Mark as Fraternal twins
          </button>
        </>
      )}
    </>
  );
}
