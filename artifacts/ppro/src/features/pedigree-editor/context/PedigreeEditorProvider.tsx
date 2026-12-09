import { createContext } from "react";
import type { PedigreeEditorContextValue } from "./types";
import { usePedigreeEditorValue } from "./use-pedigree-editor-value";

export const PedigreeEditorContext = createContext<PedigreeEditorContextValue | null>(null);

export function PedigreeEditorProvider({ id, children }: { id: number; children: React.ReactNode }) {
  const value = usePedigreeEditorValue(id);
  return <PedigreeEditorContext.Provider value={value}>{children}</PedigreeEditorContext.Provider>;
}
