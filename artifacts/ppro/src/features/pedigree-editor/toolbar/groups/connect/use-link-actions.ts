import { useState, type MouseEvent } from "react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { ConnectActionsInput } from "@/features/pedigree-editor/toolbar/groups/connect/connect-types";

type LinkInput = Pick<ConnectActionsInput,
  "linkMode" | "setLinkMode" | "setLinkSource" | "selectedIds" | "canvasNodes" | "createConsanguinityEdge" | "createCoupleEdge">;

/** True when the two nodes are a male and a female, the only pair a consanguinity link can join directly. */
function isOppositeSexPair(nodes: PedigreeNode[], idA: string, idB: string): boolean {
  const nA = nodes.find((n) => n.id === idA);
  const nB = nodes.find((n) => n.id === idB);
  return !!nA && !!nB && ((nA.type === "male" && nB.type === "female") || (nA.type === "female" && nB.type === "male"));
}

/** Click handlers for the Consanguinity, Couple and Parent-Child buttons, and the More menu state. */
export function useLinkActions(input: LinkInput) {
  const { linkMode, setLinkMode, setLinkSource, selectedIds, canvasNodes, createConsanguinityEdge, createCoupleEdge } = input;
  const [showMoreDropdown, setShowMoreDropdown] = useState(false);

  // Two selected people of opposite sex are joined directly. Otherwise the tool waits for a second click.
  const onConsanguinity = (e: MouseEvent) => {
    e.stopPropagation();
    if (selectedIds.size === 2) {
      const [idA, idB] = [...selectedIds] as [string, string];
      if (isOppositeSexPair(canvasNodes, idA, idB)) {
        createConsanguinityEdge(idA, idB);
        return;
      }
    }
    setLinkMode(linkMode === "consanguinity" ? null : "consanguinity");
    setLinkSource(null);
  };

  const onCouple = (e: MouseEvent) => {
    e.stopPropagation();
    if (selectedIds.size === 2) {
      const ids = [...selectedIds];
      createCoupleEdge(ids[0]!, ids[1]!);
      return;
    }
    setLinkMode(linkMode === "couple" ? null : "couple");
    setLinkSource(null);
    setShowMoreDropdown(false);
  };

  const onParentChild = (e: MouseEvent) => {
    e.stopPropagation();
    setLinkMode(linkMode === "parent-child" ? null : "parent-child");
    setLinkSource(null);
    setShowMoreDropdown(false);
  };

  const toggleMore = (e: MouseEvent) => {
    e.stopPropagation();
    setShowMoreDropdown((v) => !v);
  };

  return { showMoreDropdown, setShowMoreDropdown, onConsanguinity, onCouple, onParentChild, toggleMore };
}
