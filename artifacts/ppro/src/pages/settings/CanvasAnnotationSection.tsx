// Canvas settings section for the default look of annotations: size, font, style and position.
import { PanelSection } from "@/components/shared/panels/PanelSection";
import {
  AnnotationFontSizeRow,
  AnnotationFontFamilyRow,
  AnnotationStyleRow,
  AnnotationPositionRow,
} from "@/pages/settings/CanvasAnnotationControls";

export function CanvasAnnotationSection() {
  return (
    <PanelSection title="Annotation Defaults">
      <div className="space-y-4">
        <AnnotationFontSizeRow />
        <AnnotationFontFamilyRow />
        <AnnotationStyleRow />
        <AnnotationPositionRow />
      </div>
    </PanelSection>
  );
}
