import { GitBranch, GitMerge, Link2 } from "lucide-react";
import { MenuGroupLabel, MenuSeparator } from "./MenuParts";
import { ICON_CLS, MENU_BTN, MENU_DISABLED_BTN } from "./menu-classes";
import type { MenuFacts } from "./types";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** The "Connect" group: couple, parent-child and consanguinity links. Not offered for SAB or pregnancy nodes. */
export function ConnectItems({
  ctxNode,
  facts,
  onSetLinkMode,
  onClose,
}: {
  ctxNode: PedigreeNode;
  facts: MenuFacts;
  onSetLinkMode: (mode: "couple" | "parent-child" | "consanguinity", sourceId: string) => void;
  onClose: () => void;
}) {
  const { isEndpoint } = facts;
  return (
    <>
      <MenuSeparator />
      <MenuGroupLabel label="Connect" hint={isEndpoint ? "limited" : undefined} />
      {!isEndpoint ? (
        <button type="button" role="menuitem" className={MENU_BTN} onClick={() => { onSetLinkMode("couple", ctxNode.id); onClose(); }}>
          <Link2 className={ICON_CLS} /> Couple link…
        </button>
      ) : (
        <button type="button" role="menuitem" aria-disabled className={MENU_DISABLED_BTN}><Link2 className={ICON_CLS} /> Couple link <span className="ml-auto text-xs">N/A</span></button>
      )}
      {!isEndpoint ? (
        <button type="button" role="menuitem" className={MENU_BTN} onClick={() => { onSetLinkMode("parent-child", ctxNode.id); onClose(); }}>
          <GitBranch className={ICON_CLS} /> Parent→Child…
        </button>
      ) : (
        <button type="button" role="menuitem" aria-disabled className={MENU_DISABLED_BTN}><GitBranch className={ICON_CLS} /> Parent→Child <span className="ml-auto text-xs">N/A</span></button>
      )}
      {!isEndpoint ? (
        <button type="button" role="menuitem" className={MENU_BTN} onClick={() => { onSetLinkMode("consanguinity", ctxNode.id); onClose(); }}>
          <GitMerge className={ICON_CLS} /> Consanguinity…
        </button>
      ) : (
        <button type="button" role="menuitem" aria-disabled className={MENU_DISABLED_BTN}><GitMerge className={ICON_CLS} /> Consanguinity <span className="ml-auto text-xs">N/A</span></button>
      )}
    </>
  );
}
