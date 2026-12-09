import { ArrowDown } from "lucide-react";
import { MenuGroupLabel, MenuSeparator } from "./MenuParts";
import { ICON_CLS, MENU_BTN } from "./menu-classes";

/** The "Align" group, shown when several nodes are selected. */
export function AlignItems({
  onAlignSelected,
  onClose,
}: {
  onAlignSelected: (axis: "x" | "y") => void;
  onClose: () => void;
}) {
  return (
    <>
      <MenuSeparator />
      <MenuGroupLabel label="Align" />
      <button type="button" role="menuitem" className={MENU_BTN} onClick={() => { onAlignSelected("x"); onClose(); }}>
        <ArrowDown className={ICON_CLS} style={{ transform: "rotate(-90deg)" }} />
        <span>Align Horizontally (X)</span>
      </button>
      <button type="button" role="menuitem" className={MENU_BTN} onClick={() => { onAlignSelected("y"); onClose(); }}>
        <ArrowDown className={ICON_CLS} />
        <span>Align Vertically (Y)</span>
      </button>
    </>
  );
}
