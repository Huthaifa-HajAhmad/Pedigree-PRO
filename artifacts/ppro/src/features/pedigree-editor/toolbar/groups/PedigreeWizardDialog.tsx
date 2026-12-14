import { ArrowRight, ArrowLeft } from "lucide-react";
import { useState, useEffect } from "react";
import { PedigreePreview } from "./wizard/PedigreePreview";
import { WizardPlacementConfirm } from "./wizard/WizardPlacementConfirm";
import { WizardSteps } from "./wizard/WizardSteps";
import { generateWizardPedigree } from "./wizard/generator";
import type { PedigreeWizardDialogProps, PedigreeWizardConfig } from "./wizard/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { computeAutoLayout } from "@/lib/auto-layout";

export { generateWizardPedigree } from "./wizard/generator";
export type { PedigreeWizardConfig } from "./wizard/types";

export function PedigreeWizardDialog({ open, onClose, updateCanvas, canvasNodes }: PedigreeWizardDialogProps) {
  const [step, setStep] = useState<number>(1);
  const [showPlacementConfirm, setShowPlacementConfirm] = useState(false);

  // Config State
  const [generations, setGenerations] = useState<2 | 3>(3);
  const [includePaternal, setIncludePaternal] = useState(true);
  const [paternalUncles, setPaternalUncles] = useState(0);
  const [paternalAunts, setPaternalAunts] = useState(0);
  const [includeMaternal, setIncludeMaternal] = useState(true);
  const [maternalUncles, setMaternalUncles] = useState(0);
  const [maternalAunts, setMaternalAunts] = useState(0);

  const [probandSex, setProbandSex] = useState<"male" | "female" | "unknown">("male");
  const [probandAffected, setProbandAffected] = useState(false);
  const [brothers, setBrothers] = useState(0);
  const [sisters, setSisters] = useState(0);

  const [hasPartner, setHasPartner] = useState(false);
  const [partnerSex, setPartnerSex] = useState<"male" | "female" | "unknown">("female");
  const [partnerSexTouched, setPartnerSexTouched] = useState(false);
  const [sons, setSons] = useState(0);
  const [daughters, setDaughters] = useState(0);

  const [affectedFather, setAffectedFather] = useState(false);
  const [affectedMother, setAffectedMother] = useState(false);
  const [affectedPaternalGF, setAffectedPaternalGF] = useState(false);
  const [affectedPaternalGM, setAffectedPaternalGM] = useState(false);
  const [affectedMaternalGF, setAffectedMaternalGF] = useState(false);
  const [affectedMaternalGM, setAffectedMaternalGM] = useState(false);

  const [affectedBrothersCount, setAffectedBrothersCount] = useState(0);
  const [affectedSistersCount, setAffectedSistersCount] = useState(0);
  const [affectedPaternalUnclesCount, setAffectedPaternalUnclesCount] = useState(0);
  const [affectedPaternalAuntsCount, setAffectedPaternalAuntsCount] = useState(0);
  const [affectedMaternalUnclesCount, setAffectedMaternalUnclesCount] = useState(0);
  const [affectedMaternalAuntsCount, setAffectedMaternalAuntsCount] = useState(0);
  const [affectedSonsCount, setAffectedSonsCount] = useState(0);
  const [affectedDaughtersCount, setAffectedDaughtersCount] = useState(0);

  const handleProbandSexChange = (nextSex: "male" | "female" | "unknown") => {
    setProbandSex(nextSex);
    if (!partnerSexTouched) {
      if (nextSex === "male") {
        setPartnerSex("female");
      } else if (nextSex === "female") {
        setPartnerSex("male");
      }
    }
  };

  const handlePartnerSexChange = (nextSex: "male" | "female" | "unknown") => {
    setPartnerSex(nextSex);
    setPartnerSexTouched(true);
  };

  // Reset steps and config on open
  useEffect(() => {
    if (open) {
      setStep(1);
      setShowPlacementConfirm(false);

      setGenerations(3);
      setIncludePaternal(true);
      setPaternalUncles(0);
      setPaternalAunts(0);
      setIncludeMaternal(true);
      setMaternalUncles(0);
      setMaternalAunts(0);
      setProbandSex("male");
      setProbandAffected(false);
      setBrothers(0);
      setSisters(0);
      setHasPartner(false);
      setPartnerSex("female");
      setPartnerSexTouched(false);
      setSons(0);
      setDaughters(0);
      setAffectedFather(false);
      setAffectedMother(false);
      setAffectedPaternalGF(false);
      setAffectedPaternalGM(false);
      setAffectedMaternalGF(false);
      setAffectedMaternalGM(false);
      setAffectedBrothersCount(0);
      setAffectedSistersCount(0);
      setAffectedPaternalUnclesCount(0);
      setAffectedPaternalAuntsCount(0);
      setAffectedMaternalUnclesCount(0);
      setAffectedMaternalAuntsCount(0);
      setAffectedSonsCount(0);
      setAffectedDaughtersCount(0);
    }
  }, [open]);

  // Cap affected counts if limits change
  useEffect(() => {
    if (affectedBrothersCount > brothers) setAffectedBrothersCount(brothers);
    if (affectedSistersCount > sisters) setAffectedSistersCount(sisters);
    if (affectedPaternalUnclesCount > paternalUncles) setAffectedPaternalUnclesCount(paternalUncles);
    if (affectedPaternalAuntsCount > paternalAunts) setAffectedPaternalAuntsCount(paternalAunts);
    if (affectedMaternalUnclesCount > maternalUncles) setAffectedMaternalUnclesCount(maternalUncles);
    if (affectedMaternalAuntsCount > maternalAunts) setAffectedMaternalAuntsCount(maternalAunts);
    if (affectedSonsCount > sons) setAffectedSonsCount(sons);
    if (affectedDaughtersCount > daughters) setAffectedDaughtersCount(daughters);
  }, [
    brothers,
    sisters,
    paternalUncles,
    paternalAunts,
    maternalUncles,
    maternalAunts,
    sons,
    daughters,
    affectedBrothersCount,
    affectedSistersCount,
    affectedPaternalUnclesCount,
    affectedPaternalAuntsCount,
    affectedMaternalUnclesCount,
    affectedMaternalAuntsCount,
    affectedSonsCount,
    affectedDaughtersCount,
  ]);

  const currentConfig: PedigreeWizardConfig = {
    generations,
    includePaternal,
    paternalUncles,
    paternalAunts,
    includeMaternal,
    maternalUncles,
    maternalAunts,
    probandSex,
    probandAffected,
    brothers,
    sisters,
    hasPartner,
    partnerSex,
    sons,
    daughters,
    affectedFather,
    affectedMother,
    affectedPaternalGF,
    affectedPaternalGM,
    affectedMaternalGF,
    affectedMaternalGM,
    affectedBrothersCount,
    affectedSistersCount,
    affectedPaternalUnclesCount,
    affectedPaternalAuntsCount,
    affectedMaternalUnclesCount,
    affectedMaternalAuntsCount,
    affectedSonsCount,
    affectedDaughtersCount,
  };

  const handleGenerate = (mode: "replace" | "append") => {
    const ts = Date.now();
    const rawData = generateWizardPedigree(currentConfig, `w${ts}_`);

    if (rawData.nodes.length === 0) return;

    const runLayoutAndCommit = (prev: CanvasData): CanvasData => {
      const finalNodes = [...rawData.nodes];
      const finalEdges = [...rawData.edges];

      const layoutResult = computeAutoLayout(finalNodes, finalEdges, false);
      const laidOutNewNodes = finalNodes.map((n) => {
        const l = layoutResult.find((r) => r.id === n.id);
        return l ? { ...n, x: l.x, y: l.y } : n;
      });

      if (mode === "replace") {
        return { nodes: laidOutNewNodes, edges: finalEdges, annotations: [] };
      }

      const maxX = prev.nodes.reduce((max, node) => Math.max(max, node.x), -Infinity);
      const minNewX = laidOutNewNodes.reduce((min, node) => Math.min(min, node.x), Infinity);
      const shiftX =
        prev.nodes.length > 0 && Number.isFinite(maxX) && Number.isFinite(minNewX) ? maxX + 200 - minNewX : 0;

      const shiftedNodes = laidOutNewNodes.map((n) => ({ ...n, x: Math.round(n.x + shiftX) }));
      return {
        nodes: [...prev.nodes, ...shiftedNodes],
        edges: [...prev.edges, ...finalEdges],
        annotations: prev.annotations || [],
      };
    };

    updateCanvas((prev) => runLayoutAndCommit(prev));
    onClose();
  };

  const totalSteps = generations === 2 ? 4 : 5;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-5xl p-0 gap-0 overflow-hidden flex flex-col md:flex-row h-[min(38rem,calc(100dvh-2rem))]">
        {showPlacementConfirm ? (
          <div className="flex-1 flex flex-col min-h-0 bg-card">
            <div className="px-6 py-4 pr-12 border-b border-border">
              <DialogTitle className="text-base font-semibold text-foreground">Pedigree Builder</DialogTitle>
              <DialogDescription className="mt-0.5">
                Choose whether to replace the existing pedigree or place this family alongside it.
              </DialogDescription>
            </div>
            <WizardPlacementConfirm
              onReplace={() => handleGenerate("replace")}
              onAppend={() => handleGenerate("append")}
            />
            <div className="px-6 py-3.5 border-t border-border bg-card flex items-center justify-start">
              <Button variant="outline" size="sm" onClick={() => setShowPlacementConfirm(false)} className="gap-1.5">
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Back to Config
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Left Pane: Configuration Steps */}
            <div className="w-full md:w-[400px] bg-sidebar border-b md:border-b-0 md:border-r border-border flex flex-col min-h-0 shrink-0">
              <div className="px-5 py-4 pr-12 md:pr-5 border-b border-border space-y-3">
                <div>
                  <DialogTitle className="text-base font-semibold text-foreground">Pedigree Builder</DialogTitle>
                  <DialogDescription className="mt-0.5">
                    Configure generations, family members, and affected status.
                  </DialogDescription>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 flex-1">
                    {Array.from({ length: totalSteps }, (_, i) => i + 1).map((s) => (
                      <div
                        key={s}
                        className={`h-1.5 rounded-full flex-1 transition-colors duration-150 ${
                          s === step ? "bg-primary" : s < step ? "bg-primary/40" : "bg-muted-foreground/20"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] font-medium text-muted-foreground tabular-nums shrink-0">
                    Step {step} of {totalSteps}
                  </span>
                </div>
              </div>

              <WizardSteps
                step={step}
                config={{
                  generations,
                  setGenerations,
                  includePaternal,
                  setIncludePaternal,
                  paternalUncles,
                  setPaternalUncles,
                  paternalAunts,
                  setPaternalAunts,
                  includeMaternal,
                  setIncludeMaternal,
                  maternalUncles,
                  setMaternalUncles,
                  maternalAunts,
                  setMaternalAunts,
                  probandSex,
                  setProbandSex: handleProbandSexChange,
                  probandAffected,
                  setProbandAffected,
                  brothers,
                  setBrothers,
                  sisters,
                  setSisters,
                  hasPartner,
                  setHasPartner,
                  partnerSex,
                  setPartnerSex: handlePartnerSexChange,
                  sons,
                  setSons,
                  daughters,
                  setDaughters,
                  affectedFather,
                  setAffectedFather,
                  affectedMother,
                  setAffectedMother,
                  affectedPaternalGF,
                  setAffectedPaternalGF,
                  affectedPaternalGM,
                  setAffectedPaternalGM,
                  affectedMaternalGF,
                  setAffectedMaternalGF,
                  affectedMaternalGM,
                  setAffectedMaternalGM,
                  affectedBrothersCount,
                  setAffectedBrothersCount,
                  affectedSistersCount,
                  setAffectedSistersCount,
                  affectedPaternalUnclesCount,
                  setAffectedPaternalUnclesCount,
                  affectedPaternalAuntsCount,
                  setAffectedPaternalAuntsCount,
                  affectedMaternalUnclesCount,
                  setAffectedMaternalUnclesCount,
                  affectedMaternalAuntsCount,
                  setAffectedMaternalAuntsCount,
                  affectedSonsCount,
                  setAffectedSonsCount,
                  affectedDaughtersCount,
                  setAffectedDaughtersCount,
                }}
              />

              <div className="px-5 py-3.5 border-t border-border bg-card flex items-center justify-between gap-2">
                <div>
                  {step > 1 && (
                    <Button onClick={() => setStep(step - 1)} className="gap-1.5" variant="outline" size="sm">
                      <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      Back
                    </Button>
                  )}
                </div>
                <div>
                  {step < totalSteps ? (
                    <Button onClick={() => setStep(step + 1)} className="gap-1.5" variant="outline" size="sm">
                      Next
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => {
                        if (canvasNodes.length > 0) {
                          setShowPlacementConfirm(true);
                        } else {
                          handleGenerate("replace");
                        }
                      }}
                    >
                      Build Pedigree
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* Right Pane: Structure Preview */}
            <div className="flex-1 bg-muted/30 flex flex-col min-h-0 overflow-hidden">
              <div className="px-6 py-3.5 pr-12 border-b border-border bg-card flex items-center justify-between shrink-0">
                <span className="text-xs font-semibold text-foreground">Structure Preview</span>
              </div>
              <div className="flex-1 flex items-center justify-center p-6 min-h-0 overflow-hidden">
                <PedigreePreview step={step} config={currentConfig} />
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
