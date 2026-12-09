import { TrendingUp } from "lucide-react";
import { useState } from "react";
import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";
import type { InheritanceMode, RiskResult } from "@/lib/risk-calculator";
import { PanelShell } from "@/components/shared/panels/PanelShell";
import { InbreedingInfoModal } from "../modals/InbreedingInfoModal";
import { MemberRiskList } from "./MemberRiskList";
import { TIER_COLORS } from "./risk-panel-constants";
import { useRiskPanelModel } from "./risk-panel-model";
import { ResultModeTabs, RiskEntryCards, RiskBasisBox } from "./RiskResultSections";
import { ModeSelector, FamilySummary, CarrierRateSettings, PenetranceSettings, ClinicalDisclaimer } from "./RiskPanelSections";
import { InbreedingSection, XInbreedingSection } from "./RiskPanelInbreeding";
import { IndividualRiskSection } from "./RiskPanelIndividual";

export function RiskCalculatorPanel({
  result, mode, onModeChange,
}: {
  result: RiskResult;
  mode: InheritanceMode;
  onModeChange: (m: InheritanceMode) => void;
}) {
  return (
    <div className="space-y-4">
      <ResultModeTabs mode={mode} onModeChange={onModeChange} />
      <RiskEntryCards entries={result.entries} />
      <RiskBasisBox result={result} />
    </div>
  );
}

export function RiskPanelSidebar({
  canvas, mode, onModeChange, onClose, width,
}: {
  canvas: { nodes: PedigreeNode[]; edges: PedigreeEdge[] };
  mode: InheritanceMode;
  onModeChange: (m: InheritanceMode) => void;
  onClose: () => void;
  width?: string;
}) {
  const [infoModalOpen, setInfoModalOpen] = useState(false);
  const model = useRiskPanelModel(canvas, mode);

  return (
    <PanelShell title="Risk Calculator" icon={<TrendingUp className="w-4 h-4" />} onClose={onClose} width={width}>
      <ModeSelector mode={mode} onModeChange={onModeChange} />
      <FamilySummary summary={model.summary} />
      {mode === "AR" && <CarrierRateSettings carrierRate={model.carrierRate} setCarrierRate={model.setCarrierRate} />}
      <PenetranceSettings text={model.penetranceText} onTextChange={model.setPenetranceText} status={model.penetranceStatus} />
      <IndividualRiskSection validNodes={model.validNodes} effectiveFocusId={model.effectiveFocusId} onFocusChange={model.setFocusId} getDisplayName={model.getDisplayName}>
        {model.focusResult && model.focusNode && (
          <RiskCalculatorPanel result={model.focusResult} mode={mode} onModeChange={onModeChange} />
        )}
      </IndividualRiskSection>
      {model.memberRisks.length > 0 && (
        <MemberRiskList
          title={`All Members (${mode})`}
          rows={model.memberRisks}
          penetrance={model.penetranceValue}
          selectedId={model.effectiveFocusId}
          displayName={model.getDisplayName}
          textColor={(tier) => TIER_COLORS[tier].text}
          onSelect={model.setFocusId}
        />
      )}
      <InbreedingSection
        coefficients={model.inbreedingCoefficients}
        nodes={canvas.nodes}
        getDisplayName={model.getDisplayName}
        onInfo={() => setInfoModalOpen(true)}
      />
      {(mode === "XLR" || mode === "XLD") && <XInbreedingSection description={model.xDescription} />}
      <ClinicalDisclaimer />
      <InbreedingInfoModal open={infoModalOpen} onOpenChange={setInfoModalOpen} />
    </PanelShell>
  );
}
