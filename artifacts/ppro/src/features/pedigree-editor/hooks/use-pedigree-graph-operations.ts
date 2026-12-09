import type { CanvasConfig } from "../context/CanvasConfigContext";
import type { PedigreeEditorAction } from "../context/types";
import { useEdgeEdits } from "./use-edge-edits";
import { useFamilyEdits } from "./use-family-edits";

export function usePedigreeGraphOperations(
  configRef: React.MutableRefObject<CanvasConfig>,
  dispatch: (action: PedigreeEditorAction) => void
) {
  return { ...useEdgeEdits(dispatch), ...useFamilyEdits(configRef, dispatch) };
}
