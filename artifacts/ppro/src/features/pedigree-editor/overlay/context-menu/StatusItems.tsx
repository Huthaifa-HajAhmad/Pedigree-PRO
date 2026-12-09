import { CheckCircle2, Circle, CircleDot, Star, X } from "lucide-react";
import type { ReactNode } from "react";
import { MenuGroupLabel } from "./MenuParts";
import { ICON_CLS, MENU_ACTIVE_BTN, MENU_BTN, MENU_DISABLED_BTN } from "./menu-classes";
import type { MenuFacts } from "./types";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

type ToggleProp = "affected" | "carrier" | "deceased" | "proband" | "stillbirth";

type StatusProps = {
  ctxNode: PedigreeNode;
  facts: MenuFacts;
  onToggleNodeProp: (nodeId: string, prop: ToggleProp) => void;
  onClose: () => void;
};

/** "Mark X" or "Unmark X", with the word "Selected" added when several nodes are selected. */
function toggleLabel(isMulti: boolean, active: boolean, noun: string): string {
  if (isMulti) return active ? `Unmark Selected ${noun}` : `Mark Selected ${noun}`;
  return active ? `Unmark ${noun}` : `Mark ${noun}`;
}

/** A status item that switches between a plain outline icon and an active icon. */
function ToggleMenuItem({ active, activeIcon, label, onClick }: { active: boolean; activeIcon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" className={active ? MENU_ACTIVE_BTN : MENU_BTN} onClick={onClick}>
      {active ? activeIcon : <Circle className={ICON_CLS} />}
      {label}
    </button>
  );
}

/** Carrier item. Not offered for SAB nodes. */
function CarrierItem({ ctxNode, facts, onToggleNodeProp, onClose }: StatusProps) {
  const carrier = !!ctxNode.carrier;
  if (facts.isSab) {
    return (
      <button type="button" role="menuitem" aria-disabled className={MENU_DISABLED_BTN} title="SABs are not marked as carriers">
        <Circle className={ICON_CLS} />Carrier <span className="ml-auto text-xs">N/A</span>
      </button>
    );
  }
  return (
    <ToggleMenuItem
      active={carrier}
      activeIcon={<CircleDot className={`${ICON_CLS} text-primary`} />}
      label={toggleLabel(facts.isMultiSelect, carrier, "Carrier")}
      onClick={() => { onToggleNodeProp(ctxNode.id, "carrier"); onClose(); }}
    />
  );
}

/** Deceased item. SAB and pregnancy nodes show it as implied instead. */
function DeceasedItem({ ctxNode, facts, onToggleNodeProp, onClose }: StatusProps) {
  const deceased = !!ctxNode.deceased;
  if (facts.isEndpoint) {
    return (
      <button type="button" role="menuitem" aria-disabled className={MENU_DISABLED_BTN} title={facts.isPregnancy ? "Deceased pregnancy should be SAB" : "SAB implies deceased"}>
        <X className={ICON_CLS} />Deceased
        <span className="ml-auto text-xs">{facts.isPregnancy ? "→ use SAB" : "implicit"}</span>
      </button>
    );
  }
  return (
    <ToggleMenuItem
      active={deceased}
      activeIcon={<X className={`${ICON_CLS} text-primary`} />}
      label={toggleLabel(facts.isMultiSelect, deceased, "Deceased")}
      onClick={() => { onToggleNodeProp(ctxNode.id, "deceased"); onClose(); }}
    />
  );
}

/** Stillbirth and proband items. Hidden for SAB nodes and pregnancies, as before. */
function StillbirthAndProbandItems({ ctxNode, facts, onToggleNodeProp, onClose }: StatusProps) {
  const { isPregnancy, isSab, isMultiSelect, otherProband } = facts;
  const stillbirth = !!ctxNode.stillbirth;
  const proband = !!ctxNode.proband;
  const probandLabel = proband ? "Remove Proband" : otherProband ? "Set Proband (replace)" : "Set as Proband";
  return (
    <>
      {!(isPregnancy || isSab) && (
        <ToggleMenuItem
          active={stillbirth}
          activeIcon={<CheckCircle2 className={`${ICON_CLS} text-primary`} />}
          label={toggleLabel(isMultiSelect, stillbirth, "Stillbirth")}
          onClick={() => { onToggleNodeProp(ctxNode.id, "stillbirth"); onClose(); }}
        />
      )}
      {!isSab && !isMultiSelect && (
        <ToggleMenuItem
          active={proband}
          activeIcon={<Star className={`${ICON_CLS} text-primary`} />}
          label={probandLabel}
          onClick={() => { onToggleNodeProp(ctxNode.id, "proband"); onClose(); }}
        />
      )}
    </>
  );
}

/** The "Status" group: affected, carrier, deceased, then stillbirth and proband. */
export function StatusItems(props: StatusProps) {
  const { ctxNode, facts, onToggleNodeProp, onClose } = props;
  const affected = !!ctxNode.affected;
  return (
    <>
      <MenuGroupLabel label="Status" />
      <ToggleMenuItem
        active={affected}
        activeIcon={<CheckCircle2 className={`${ICON_CLS} text-primary`} />}
        label={toggleLabel(facts.isMultiSelect, affected, "Affected")}
        onClick={() => { onToggleNodeProp(ctxNode.id, "affected"); onClose(); }}
      />
      <CarrierItem {...props} />
      <DeceasedItem {...props} />
      <StillbirthAndProbandItems {...props} />
    </>
  );
}
