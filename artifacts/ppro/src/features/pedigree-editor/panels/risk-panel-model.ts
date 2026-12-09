import { useMemo, useState } from "react";
import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";
import { computeRisk, type InheritanceMode } from "@/lib/risk-calculator";
import { readPenetranceInput } from "@/lib/risk-penetrance";
import { calculateInbreeding, describeXInbreeding } from "@/lib/inbreeding";
import { computeAutoLabels } from "@/lib/pedigree-labels";
import { useRiskSettings } from "@/features/pedigree-editor/context/RiskSettingsContext";
import { memberFigure } from "./MemberRiskList";

interface Canvas {
  nodes: PedigreeNode[];
  edges: PedigreeEdge[];
}

// Sab and pregnancy entries are not people for risk purposes, so they are left out of the lists.
function isListedPerson(n: PedigreeNode): boolean {
  return n.type !== "sab" && n.type !== "pregnancy";
}

// The clinical copy of the canvas. It is replaced only when a clinical field changes, so the figures are not rebuilt
// for a move or a colour change.
function useClinicalData(canvas: Canvas) {
  const nodeSignature = JSON.stringify(canvas.nodes.map(n => [n.id, n.type, n.affected, n.carrier, n.proband, n.label, n.phenotypeStatus]));
  const edgeSignature = JSON.stringify(canvas.edges.map(e => [e.type, e.sourceId, e.targetId]));
  const clinicalNodes = useMemo(() => canvas.nodes, [nodeSignature]);
  const clinicalEdges = useMemo(() => canvas.edges, [edgeSignature]);

  const inbreedingCoefficients = useMemo(() => {
    return calculateInbreeding(clinicalNodes, clinicalEdges);
  }, [clinicalNodes, clinicalEdges]);

  const autoLabels = useMemo(() => {
    return computeAutoLabels(canvas.nodes, canvas.edges);
  }, [canvas.nodes, canvas.edges]);

  return { clinicalNodes, clinicalEdges, inbreedingCoefficients, autoLabels };
}

type ClinicalData = ReturnType<typeof useClinicalData>;

/** The risk for the focused person, the risk for every listed person, and the X-linked inbreeding note. */
function useRiskFigures(
  clinical: ClinicalData,
  focusId: string | null,
  mode: InheritanceMode,
  carrierRate: number | undefined,
  penetrance: number | undefined,
) {
  const { clinicalNodes, clinicalEdges } = clinical;

  const focusResult = useMemo(
    () => focusId ? computeRisk(clinicalNodes, clinicalEdges, focusId, mode, carrierRate, penetrance) : null,
    [clinicalNodes, clinicalEdges, focusId, mode, carrierRate, penetrance],
  );

  const memberRisks = useMemo(() => (
    clinicalNodes
      .filter(isListedPerson)
      .map((n) => {
        const result = computeRisk(clinicalNodes, clinicalEdges, n.id, mode, carrierRate, penetrance);
        return { node: n, figure: memberFigure(result) };
      })
      .sort((a, b) => (b.figure?.value ?? 0) - (a.figure?.value ?? 0))
  ), [clinicalNodes, clinicalEdges, mode, carrierRate, penetrance]);

  const xDescription = useMemo(() => focusId ? describeXInbreeding(clinicalNodes, clinicalEdges, focusId) : "Select an individual to calculate X-linked inbreeding.", [clinicalNodes, clinicalEdges, focusId]);

  return { focusResult, memberRisks, xDescription };
}

/**
 * Everything the risk sidebar shows and every setting it changes. The focused person defaults to the proband.
 * Carrier frequency and penetrance live above the panel, so they survive closing it and reach the PDF.
 */
export function useRiskPanelModel(canvas: Canvas, mode: InheritanceMode) {
  const [focusId, setFocusId] = useState<string | null>(null);
  const {
    carrierFrequency: carrierRate, setCarrierFrequency: setCarrierRate,
    penetranceText, setPenetranceText, penetrance: penetranceValue,
  } = useRiskSettings();
  const penetranceStatus = readPenetranceInput(penetranceText).status;

  const clinical = useClinicalData(canvas);
  const proband = canvas.nodes.find((n) => n.proband);
  const effectiveFocusId = focusId ?? proband?.id ?? null;
  const focusNode = effectiveFocusId ? (canvas.nodes.find((n) => n.id === effectiveFocusId) ?? null) : null;
  const figures = useRiskFigures(clinical, effectiveFocusId, mode, carrierRate, penetranceValue);

  const getDisplayName = (n: PedigreeNode) => {
    const roman = clinical.autoLabels.get(n.id);
    const baseLabel = n.label || n.type;
    return roman ? `${roman} — ${baseLabel}` : baseLabel;
  };

  const summary = useMemo(() => {
    const valid = canvas.nodes.filter(isListedPerson);
    return {
      total: valid.length,
      affected: valid.filter((n) => n.affected).length,
      carriers: valid.filter((n) => n.carrier && !n.affected).length,
      proband: valid.filter((n) => n.proband).length,
    };
  }, [canvas.nodes]);

  return {
    setFocusId,
    effectiveFocusId,
    focusNode,
    summary,
    validNodes: canvas.nodes.filter(isListedPerson),
    getDisplayName,
    inbreedingCoefficients: clinical.inbreedingCoefficients,
    ...figures,
    carrierRate,
    setCarrierRate,
    penetranceText,
    setPenetranceText,
    penetranceStatus,
    penetranceValue,
  };
}
