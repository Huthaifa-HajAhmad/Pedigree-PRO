export interface TabEntry {
  id: number;
  title: string;
}

export type SaveStatus = "idle" | "saving" | "saved";

/** Where the right-click menu opened, and the tab it is for. */
export interface TabMenuState {
  x: number;
  y: number;
  tab: TabEntry;
}
