import { Hash, User, Calendar, Eye, Settings } from "lucide-react";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import { usePedigreeEditor } from "@/features/pedigree-editor/context";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { ToggleRow } from "./ToggleRow";
import { AutoLabelOptions, AgeLabelOptions, RailModeOptions } from "@/features/pedigree-editor/panels/settings/label-controls";
import { LabelActionButtons } from "@/features/pedigree-editor/panels/settings/LabelActionButtons";

export function LabelsAndLayoutSection() {
  const { state, dispatch, ops } = usePedigreeEditor();

  return (
    <PanelSection title="Labels & Layout" icon={<Hash className="w-3.5 h-3.5" />} defaultOpen={false}>
      <div className="space-y-3">
        <LabelToggleRows />

        <ToggleRow
          label="Generation Rail"
          description="Show vertical Roman numeral rail on the left"
          checked={state.showGenerationRail}
          onChange={() => dispatch({ type: "SET_STATE", patch: { showGenerationRail: !state.showGenerationRail } })}
          icon={<Eye className="w-3.5 h-3.5" />}
        />
        {state.showGenerationRail && (
          <RailModeOptions
            mode={state.generationRailMode}
            onChange={(generationRailMode) => dispatch({ type: "SET_STATE", patch: { generationRailMode } })}
          />
        )}

        <ToggleRow
          label="Live Layout"
          description="Auto-arrange canvas during drawing"
          checked={state.liveLayout}
          onChange={() => {
            dispatch({ type: "SET_STATE", patch: { liveLayout: !state.liveLayout } });
            if (!state.liveLayout) ops.runAutoLayout(true, true);
          }}
          icon={<Settings className="w-3.5 h-3.5" />}
        />

        <LabelActionButtons />
      </div>
    </PanelSection>
  );
}

/** Generation, relationship and age label toggles, each with its own options when on. */
function LabelToggleRows() {
  const { state, dispatch } = usePedigreeEditor();
  const { config, updateConfig } = useCanvasConfig();
  const showRelationship = config.showRelationshipLabels ?? true;
  const showAge = config.showAge ?? true;

  return (
    <>
      <ToggleRow
        label="Generation Labels"
        description="Show auto-generated labels (I-1, II-3)"
        checked={state.showAutoLabels}
        onChange={() => dispatch({ type: "SET_STATE", patch: { showAutoLabels: !state.showAutoLabels } })}
        icon={<Hash className="w-3.5 h-3.5" />}
      />
      {state.showAutoLabels && <AutoLabelOptions />}

      <ToggleRow
        label="Relationship Labels"
        description="Show relationship names (e.g., Uncle, Sister) under node symbols"
        checked={showRelationship}
        onChange={() => updateConfig({ showRelationshipLabels: !showRelationship })}
        icon={<User className="w-3.5 h-3.5" />}
      />
      <ToggleRow
        label="Show Node Age"
        description="Show age/DOB under node symbols"
        checked={showAge}
        onChange={() => updateConfig({ showAge: !showAge })}
        icon={<Calendar className="w-3.5 h-3.5" />}
      />
      {showAge && <AgeLabelOptions />}
    </>
  );
}
