import { AlertTriangle, Baby, ChevronRight, Circle, Diamond, Square } from "lucide-react";
import type { ReactNode } from "react";
import { TypeIcon } from "./MenuParts";
import { ICON_CLS, MENU_BTN, MENU_DISABLED_BTN } from "./menu-classes";
import type { MenuFacts, MenuUi } from "./types";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

type TypeKey = PedigreeNode["type"];
type TypeOption = { key: TypeKey; label: string; disabled: boolean; title?: string };

const TYPE_ICONS: Record<TypeKey, ReactNode> = {
  male: <Square className={ICON_CLS} />,
  female: <Circle className={ICON_CLS} />,
  unknown: <Diamond className={ICON_CLS} />,
  pregnancy: <Baby className={ICON_CLS} />,
  sab: <AlertTriangle className={ICON_CLS} />,
};

/** Male, female and unknown sex options. */
function sexOptions(ctxType: TypeKey, hasChildren: boolean): TypeOption[] {
  return [
    { key: "male", label: "Male", disabled: ctxType === "male" },
    { key: "female", label: "Female", disabled: ctxType === "female" },
    { key: "unknown", label: "Unknown sex", disabled: ctxType === "unknown" || hasChildren, title: hasChildren ? "Nodes with children cannot be unknown sex" : undefined },
  ];
}

function pregnancyOption(ctxType: TypeKey, facts: MenuFacts): TypeOption {
  const { isMale, isSab, hasChildren } = facts;
  return {
    key: "pregnancy",
    label: "Pregnancy",
    disabled: isMale || isSab || hasChildren || ctxType === "pregnancy",
    title: isMale ? "Males cannot carry a pregnancy" : hasChildren ? "Nodes with children cannot be pregnancy" : undefined,
  };
}

function sabOption(ctxType: TypeKey, facts: MenuFacts): TypeOption {
  const { isPregnancy, hasChildren } = facts;
  return {
    key: "sab",
    label: isPregnancy ? "Mark as Loss (SAB)" : "Spontaneous Abortion (SAB)",
    disabled: (ctxType === "sab" && !isPregnancy) || hasChildren,
    title: hasChildren ? "Nodes with children cannot be SAB" : isPregnancy ? undefined : "Already SAB",
  };
}

/** The sexes and SAB/pregnancy options, with whether each one is unavailable for this node. */
function typeOptionsFor(ctxType: TypeKey, facts: MenuFacts): TypeOption[] {
  return [...sexOptions(ctxType, facts.hasChildren), pregnancyOption(ctxType, facts), sabOption(ctxType, facts)];
}

/** "Set Type" item. Opens a flyout that lists the sexes and SAB/pregnancy options this node can take. */
export function SetTypeItem({
  ctxNode,
  facts,
  ui,
  onPickType,
}: {
  ctxNode: PedigreeNode;
  facts: MenuFacts;
  ui: MenuUi;
  onPickType: (type: TypeKey) => void;
}) {
  const { hover, typeFlyoutPos } = ui;
  const { typeButtonRef, typeFlyoutRef } = ui.refs;

  return (
    <div className="relative group">
      <button ref={typeButtonRef} type="button" role="menuitem" className={MENU_BTN} onClick={() => { hover.setExpandType((v) => !v); hover.setExpandAdd(false); }} onMouseEnter={hover.handleTypeEnter} onMouseLeave={hover.handleTypeLeave} aria-haspopup="menu" aria-expanded={hover.expandType}>
        <TypeIcon type={ctxNode.type} />
        <span className="flex-1">{facts.isMultiSelect ? "Set Type for Selected" : "Set Type"}</span>
        <ChevronRight className="w-3 h-3 text-muted-foreground" />
      </button>
      {hover.expandType && typeFlyoutPos && (
        <div ref={typeFlyoutRef} role="menu" className="fixed z-50 min-w-[180px] border border-border rounded-md shadow-xl bg-popover"
          style={{ left: typeFlyoutPos.left, top: typeFlyoutPos.top }}
          onMouseEnter={hover.cancelTypeTimer}
          onMouseLeave={hover.handleTypeLeave}>
          {typeOptionsFor(ctxNode.type, facts).map((opt) => (
            <button
              key={opt.key}
              type="button"
              role="menuitem"
              aria-disabled={opt.disabled}
              title={opt.title}
              className={opt.disabled ? MENU_DISABLED_BTN : MENU_BTN}
              onClick={() => {
                if (opt.disabled) return;
                onPickType(opt.key);
              }}
            >
              {TYPE_ICONS[opt.key]}
              {opt.label}
              {opt.disabled && <span className="ml-auto text-xs">N/A</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
