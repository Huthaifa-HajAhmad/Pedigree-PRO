export const ICON_CLS = "w-3 h-3 flex-shrink-0";

const BASE_BTN = "w-full text-left px-3 py-1.5 text-xs hover:bg-accent transition-colors flex items-center gap-2";

/** A normal menu item. */
export const MENU_BTN = BASE_BTN;
/** A menu item that is currently on (for example, an affected node's "Unmark Affected"). */
export const MENU_ACTIVE_BTN = BASE_BTN + " text-primary font-medium";
/** The delete item. */
export const MENU_DANGER_BTN = BASE_BTN + " text-red-400 hover:text-red-300";
/** A menu item that cannot be used for this node. */
export const MENU_DISABLED_BTN = BASE_BTN + " opacity-40 cursor-not-allowed";
