// The Canvas tab: document size, node and edge styles, annotation defaults and reset.
import { RotateCcw } from "lucide-react";
import { DEFAULT_CANVAS_CONFIG } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { DocumentSizeSection } from "@/features/pedigree-editor/panels/settings/DocumentSizeSection";
import { NodeGeometrySection } from "@/pages/settings/NodeGeometrySection";
import { EdgeStyleSection } from "@/pages/settings/EdgeStyleSection";
import { CanvasAnnotationSection } from "@/pages/settings/CanvasAnnotationSection";
import { useCanvasSettings } from "@/pages/settings/useCanvasSettings";

export function CanvasTab() {
  const { config, ctxUpdate } = useCanvasSettings();

  const resetConfig = () => {
    ctxUpdate({ ...DEFAULT_CANVAS_CONFIG });
  };

  return (
    <div className="space-y-6">
      <DocumentSizeSection
        value={config.documentBounds}
        genGrid={config.genGrid}
        onChange={(documentBounds) => ctxUpdate({ documentBounds })}
      />
      <NodeGeometrySection />
      <EdgeStyleSection />
      <CanvasAnnotationSection />

      <button
        type="button"
        onClick={resetConfig}
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <RotateCcw className="w-3 h-3" /> Reset to defaults
      </button>
    </div>
  );
}
