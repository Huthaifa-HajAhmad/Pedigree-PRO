// Reads the canvas settings and writes changes back through the canvas config context.
import { useCanvasConfig, DEFAULT_CANVAS_CONFIG } from "@/features/pedigree-editor/context/CanvasConfigContext";

export function useCanvasSettings() {
  const { config, updateConfig: ctxUpdate } = useCanvasConfig();

  const updateConfig = (key: string, value: number | string | boolean) => {
    ctxUpdate({ [key]: value } as Partial<typeof DEFAULT_CANVAS_CONFIG>);
  };

  return { config, ctxUpdate, updateConfig };
}
