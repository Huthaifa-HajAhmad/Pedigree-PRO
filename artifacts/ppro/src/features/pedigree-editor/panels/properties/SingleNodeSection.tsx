import { User, Dna, MessageSquare, Stethoscope, Trash2, Plus, Pin, ArrowUpRight, Slash, Sparkles } from "lucide-react";
import React, { useState, useEffect, useRef } from "react";
import { GenotypeField } from "./GenotypeControls";
import { NodeAppearanceSection } from "./NodeAppearanceSection";
import { calculateAgeFromDob, formatNodeDisplayName } from "./types";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import { PanelShell } from "@/components/shared/panels/PanelShell";
import type { PedigreeNode, PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";
import { AnnotationEditorPanel } from "@/features/pedigree-editor/panels/AnnotationEditorPanel";

const SEX_OPTIONS = [
  { value: "male" as const, label: "Male", short: "Male" },
  { value: "female" as const, label: "Female", short: "Female" },
  { value: "unknown" as const, label: "Unknown", short: "Unk" },
  { value: "pregnancy" as const, label: "Pregnancy", short: "Preg" },
  { value: "sab" as const, label: "SAB", short: "SAB" },
];

const STATUS_OPTIONS = [
  { value: "unaffected" as const, label: "Unaffected" },
  { value: "affected" as const, label: "Affected" },
  { value: "carrier" as const, label: "Carrier" },
];

export function SingleNodeSection({
  singleSelected,
  autoLabel,
  canvasAnnotations,
  selectedAnnotationId,
  onUpdateSelectedNode,
  onDeleteSelected,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onSelectAnnotation,
  onReorderAnnotations,
}: {
  singleSelected: PedigreeNode;
  autoLabel?: string;
  canvasAnnotations: PedigreeAnnotation[];
  selectedAnnotationId: string | null;
  onUpdateSelectedNode: (updates: Partial<PedigreeNode>) => void;
  onDeleteSelected: () => void;
  onAddAnnotation: (nodeId: string) => void;
  onUpdateAnnotation: (annId: string, updates: Partial<PedigreeAnnotation>) => void;
  onDeleteAnnotation: (annId: string) => void;
  onSelectAnnotation: (annId: string | null) => void;
  onReorderAnnotations?: (annId: string, direction: "up" | "down") => void;
}) {
  const [genotypeRowsCount, setGenotypeRowsCount] = useState(1);
  const pendingGenotypeFocus = useRef<number | null>(null);

  useEffect(() => {
    let count = 1;
    if (singleSelected.genotype2 !== undefined) {
      count = 2;
    }
    if (singleSelected.additionalGenotypes && singleSelected.additionalGenotypes.length > 0) {
      count = 2 + singleSelected.additionalGenotypes.length;
    }
    setGenotypeRowsCount(count);
  }, [singleSelected.id, singleSelected.genotype2, singleSelected.additionalGenotypes]);

  // Focus the freshly added genotype row so typing can continue immediately.
  useEffect(() => {
    const idx = pendingGenotypeFocus.current;
    if (idx === null) return;
    pendingGenotypeFocus.current = null;
    const frame = requestAnimationFrame(() => {
      document.getElementById(`prop-node-genotype-${idx}`)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [genotypeRowsCount]);

  const getStatus = (node: PedigreeNode) => (node.affected ? "affected" : node.carrier ? "carrier" : "unaffected");
  const applyStatus = (status: string) => {
    const upd: Partial<PedigreeNode> = {
      affected: status === "affected",
      carrier: status === "carrier",
    };
    if (status !== "affected") {
      upd.shading = undefined;
    }
    onUpdateSelectedNode(upd);
  };

  const displayTitle = formatNodeDisplayName(singleSelected, autoLabel);
  const sexBadge = SEX_OPTIONS.find((s) => s.value === singleSelected.type)?.label ?? singleSelected.type;
  const nodeAnns = canvasAnnotations.filter((a) => a.nodeId === singleSelected.id);

  const inputClass =
    "w-full h-8 bg-muted/25 border border-border/70 rounded-lg px-2.5 text-xs text-foreground placeholder:text-muted-foreground/55 outline-none hover:bg-muted/40 focus:bg-background focus:border-primary/50 focus:ring-2 focus:ring-primary/15 transition-[background-color,border-color,box-shadow] duration-150";

  return (
    <PanelShell
      key={`single-${singleSelected.id}`}
      title={displayTitle}
      subtitle={sexBadge}
      icon={<User className="w-3.5 h-3.5" />}
      width="w-full"
    >
      {/* Identity & Demographics */}
      <PanelSection title="Identity" icon={<User className="w-3.5 h-3.5" />}>
        <div className="space-y-2.5">
          <div>
            <label
              htmlFor="prop-node-label"
              className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1"
            >
              Name / Label
            </label>
            <input
              id="prop-node-label"
              data-testid="input-node-label"
              value={singleSelected.label ?? ""}
              onChange={(e) => onUpdateSelectedNode({ label: e.target.value })}
              placeholder={autoLabel ? `${autoLabel} (auto)` : "e.g. Mother, Proband"}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="prop-node-age"
                className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1"
              >
                Age
              </label>
              <input
                id="prop-node-age"
                data-testid="input-node-age"
                value={singleSelected.age ?? ""}
                onChange={(e) => onUpdateSelectedNode({ age: e.target.value || undefined })}
                placeholder="42 or 3m"
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div>
              <label
                htmlFor="prop-node-inside-text"
                className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1"
              >
                Inside Text
              </label>
              <input
                id="prop-node-inside-text"
                data-testid="input-node-inside-text"
                value={singleSelected.insideText ?? ""}
                onChange={(e) => onUpdateSelectedNode({ insideText: e.target.value || undefined })}
                placeholder="e.g. 3, n"
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="prop-node-dob"
              className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1"
            >
              Date of Birth
            </label>
            <input
              id="prop-node-dob"
              type="date"
              value={singleSelected.dob ?? ""}
              onChange={(e) => {
                const dobVal = e.target.value;
                const calculatedAge = calculateAgeFromDob(dobVal);
                onUpdateSelectedNode({
                  dob: dobVal || undefined,
                  age: calculatedAge || singleSelected.age,
                });
              }}
              className={`${inputClass} tabular-nums text-muted-foreground`}
            />
          </div>
        </div>
      </PanelSection>

      {/* Clinical Symbol, Status, Appearance & Genotype */}
      <PanelSection title="Clinical & Symbol" icon={<Dna className="w-3.5 h-3.5" />}>
        <div className="space-y-4">
          {/* Sex / Symbol Grid */}
          <div>
            <span
              id="prop-node-sex-label"
              className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5"
            >
              Symbol / Sex
            </span>
            <div
              role="group"
              aria-labelledby="prop-node-sex-label"
              className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-muted/45 border border-border/60"
            >
              {SEX_OPTIONS.map((opt) => {
                const t = opt.value;
                const isActive = singleSelected.type === t;
                return (
                  <button
                    type="button"
                    key={t}
                    data-testid={`button-sex-${t}`}
                    aria-label={`Set sex to ${opt.label}`}
                    aria-pressed={isActive}
                    onClick={() => onUpdateSelectedNode({ type: t })}
                    title={opt.label}
                    className={`flex flex-col items-center justify-center gap-1 py-1.5 px-0.5 rounded-md border transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                      isActive
                        ? "bg-card text-primary border-border/80 shadow-xs font-semibold"
                        : "border-transparent text-muted-foreground hover:text-foreground hover:bg-card/45"
                    }`}
                  >
                    <svg
                      aria-hidden="true"
                      className="w-4 h-4 flex-shrink-0"
                      viewBox="-10 -10 20 20"
                      fill="none"
                      stroke="currentColor"
                    >
                      {(() => {
                        const sw = 1.7;
                        if (t === "male")
                          return <rect x={-6.5} y={-6.5} width={13} height={13} strokeWidth={sw} rx={0.5} />;
                        if (t === "female") return <circle cx={0} cy={0} r={6.5} strokeWidth={sw} />;
                        if (t === "sab") return <polygon points="0,-6.5 -6.5,6.5 6.5,6.5" strokeWidth={sw} />;
                        if (t === "pregnancy")
                          return (
                            <>
                              <rect
                                x={-6}
                                y={-6}
                                width={12}
                                height={12}
                                strokeWidth={sw}
                                rx={0.5}
                                transform="rotate(45)"
                              />
                              <text
                                x={0}
                                y={0.5}
                                textAnchor="middle"
                                dominantBaseline="central"
                                fontSize={6.5}
                                fontWeight="bold"
                                fill="currentColor"
                                stroke="none"
                                style={{ fontFamily: "JetBrains Mono, monospace" }}
                              >
                                P
                              </text>
                            </>
                          );
                        return (
                          <rect x={-6} y={-6} width={12} height={12} strokeWidth={sw} rx={0.5} transform="rotate(45)" />
                        );
                      })()}
                    </svg>
                    <span className="text-[9.5px] leading-none tracking-tight">{opt.short}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Clinical Status & Flags */}
          <div className="space-y-2">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
              Clinical Status
            </span>
            <div
              role="group"
              aria-label="Clinical status"
              className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-muted/45 border border-border/60"
            >
              {STATUS_OPTIONS.map((opt) => {
                const isActive = getStatus(singleSelected) === opt.value;
                return (
                  <button
                    type="button"
                    key={opt.value}
                    data-testid={`button-status-${opt.value}`}
                    aria-pressed={isActive}
                    onClick={() => applyStatus(opt.value)}
                    className={`flex items-center justify-center gap-1.5 py-1.5 px-1.5 rounded-md text-[10.5px] font-medium border transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                      isActive
                        ? "bg-card text-primary border-border/80 shadow-xs font-semibold"
                        : "border-transparent text-muted-foreground hover:text-foreground hover:bg-card/45"
                    }`}
                  >
                    <svg aria-hidden="true" width={10} height={10} viewBox="-6 -6 12 12" className="shrink-0">
                      <circle
                        cx={0}
                        cy={0}
                        r={4.5}
                        fill={opt.value === "affected" ? "currentColor" : "none"}
                        stroke="currentColor"
                        strokeWidth={1.5}
                      />
                      {opt.value === "carrier" && <circle cx={0} cy={0} r={1.8} fill="currentColor" />}
                    </svg>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Individual flags">
              {(
                [
                  { key: "deceased" as const, label: "Deceased", disabled: false, icon: <Slash className="w-3 h-3" /> },
                  {
                    key: "stillbirth" as const,
                    label: "Stillbirth",
                    disabled: singleSelected.type === "pregnancy" || singleSelected.type === "sab",
                    icon: <Sparkles className="w-3 h-3" />,
                  },
                  {
                    key: "proband" as const,
                    label: "Proband",
                    disabled: false,
                    icon: <ArrowUpRight className="w-3 h-3" />,
                  },
                  { key: "pinned" as const, label: "Pinned", disabled: false, icon: <Pin className="w-3 h-3" /> },
                ] as const
              ).map((opt) => {
                const isActive = !!singleSelected[opt.key];
                const disabled = opt.disabled;
                return (
                  <button
                    type="button"
                    key={opt.key}
                    data-testid={`toggle-${opt.key}`}
                    aria-pressed={isActive}
                    disabled={disabled}
                    onClick={() => {
                      if (disabled) return;
                      const nextVal = !singleSelected[opt.key];
                      const updates: Partial<PedigreeNode> = { [opt.key]: nextVal };
                      if (opt.key === "stillbirth" && nextVal) {
                        updates.deceased = true;
                      }
                      onUpdateSelectedNode(updates);
                    }}
                    className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-[transform,background-color,border-color,color] duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                      disabled
                        ? "opacity-40 cursor-not-allowed bg-muted/20 border-border/40 text-muted-foreground"
                        : isActive
                          ? "bg-primary/10 text-primary border-primary/35 shadow-2xs font-semibold active:scale-[0.97]"
                          : "bg-muted/25 border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/45 active:scale-[0.97]"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      {opt.icon}
                      {opt.label}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`w-1.5 h-1.5 rounded-full shrink-0 transition-colors ${
                        isActive ? "bg-primary" : "bg-border"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-border/50 pt-3">
            <NodeAppearanceSection singleSelected={singleSelected} onUpdateSelectedNode={onUpdateSelectedNode} />
          </div>

          {(singleSelected.shading || singleSelected.affected) && (
            <div className="pt-1">
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="prop-node-condition"
                  className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider"
                >
                  Phenotype / Condition
                </label>
                <span className="text-[9.5px] font-medium text-muted-foreground/80 bg-muted/60 px-1.5 py-0.5 rounded-md">
                  Legend
                </span>
              </div>
              <input
                id="prop-node-condition"
                value={singleSelected.condition ?? ""}
                onChange={(e) => onUpdateSelectedNode({ condition: e.target.value || undefined })}
                placeholder="e.g. Breast Cancer, Lynch Syndrome"
                className={inputClass}
              />
            </div>
          )}

          {/* Genotype Rows */}
          <div className="border-t border-border/50 pt-3 space-y-3">
            {(() => {
              const allGenotypes: string[] = [];
              allGenotypes.push(singleSelected.genotype ?? "");
              allGenotypes.push(singleSelected.genotype2 ?? "");
              if (singleSelected.additionalGenotypes) {
                allGenotypes.push(...singleSelected.additionalGenotypes);
              }

              while (allGenotypes.length < genotypeRowsCount) {
                allGenotypes.push("");
              }

              const handleGenotypeChange = (idx: number, val: string) => {
                const newGenotypes = [...allGenotypes];
                newGenotypes[idx] = val;
                const genotype = newGenotypes[0] || undefined;
                const genotype2 = newGenotypes[1] || undefined;
                const additionalGenotypes = newGenotypes.slice(2).length > 0 ? newGenotypes.slice(2) : undefined;
                onUpdateSelectedNode({ genotype, genotype2, additionalGenotypes });
              };

              const handleRemoveRow = (idx: number) => {
                const newGenotypes = [...allGenotypes];
                newGenotypes.splice(idx, 1);
                const genotype = newGenotypes[0] || undefined;
                const genotype2 = newGenotypes[1] || undefined;
                const additionalGenotypes = newGenotypes.slice(2).length > 0 ? newGenotypes.slice(2) : undefined;
                onUpdateSelectedNode({ genotype, genotype2, additionalGenotypes });
                setGenotypeRowsCount((prev) => Math.max(1, prev - 1));
              };

              return (
                <div className="space-y-3">
                  {allGenotypes.slice(0, genotypeRowsCount).map((gVal, idx) => (
                    <div key={idx}>
                      <GenotypeField
                        inputId={`prop-node-genotype-${idx}`}
                        label={idx === 0 ? "Genotype" : `Row ${idx + 1}`}
                        value={gVal}
                        onChange={(next) => handleGenotypeChange(idx, next)}
                        onAdd={
                          idx === 0
                            ? () => {
                                pendingGenotypeFocus.current = genotypeRowsCount;
                                setGenotypeRowsCount((prev) => prev + 1);
                              }
                            : undefined
                        }
                        onRemove={idx > 0 ? () => handleRemoveRow(idx) : undefined}
                        showHemizygous={singleSelected.type !== "female"}
                      />
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>
      </PanelSection>

      {/* Annotations */}
      <PanelSection
        title="Annotations"
        icon={<MessageSquare className="w-3.5 h-3.5" />}
        defaultOpen={true}
        badge={
          nodeAnns.length > 0 ? (
            <span className="text-[10px] font-semibold tabular-nums text-muted-foreground bg-muted/70 border border-border/50 px-1.5 py-0.5 rounded-md leading-none">
              {nodeAnns.length}
            </span>
          ) : undefined
        }
      >
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => onAddAnnotation(singleSelected.id)}
            className="w-full h-8 rounded-lg border border-dashed border-primary/35 hover:border-primary/60 text-primary bg-primary/[0.04] hover:bg-primary/10 text-xs font-medium transition-[transform,background-color,border-color] duration-150 flex items-center justify-center gap-1.5 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <Plus className="w-3.5 h-3.5" /> Add Annotation
          </button>
          {nodeAnns.length > 0 && (
            <div className="space-y-2">
              {nodeAnns.map((ann, annIdx) => (
                <AnnotationEditorPanel
                  key={ann.id}
                  annotation={ann}
                  isSelected={selectedAnnotationId === ann.id}
                  onSelect={() => onSelectAnnotation(selectedAnnotationId === ann.id ? null : ann.id)}
                  onUpdate={(updates) => onUpdateAnnotation(ann.id, updates)}
                  onDelete={() => onDeleteAnnotation(ann.id)}
                  onReorder={(direction) => onReorderAnnotations?.(ann.id, direction)}
                  isFirst={annIdx === 0}
                  isLast={annIdx === nodeAnns.length - 1}
                />
              ))}
            </div>
          )}
        </div>
      </PanelSection>

      {/* Clinical Notes */}
      <PanelSection title="Clinical Notes" icon={<Stethoscope className="w-3.5 h-3.5" />} defaultOpen={false}>
        <textarea
          id="prop-node-notes"
          value={singleSelected.notes ?? ""}
          onChange={(e) => onUpdateSelectedNode({ notes: e.target.value })}
          placeholder="Longer clinical observations…"
          rows={3}
          className="w-full bg-muted/25 border border-border/70 rounded-lg px-2.5 py-2 text-xs text-foreground placeholder:text-muted-foreground/55 outline-none hover:bg-muted/40 focus:bg-background focus:border-primary/50 focus:ring-2 focus:ring-primary/15 transition-[background-color,border-color,box-shadow] duration-150 resize-none"
        />
      </PanelSection>

      {/* Delete */}
      <button
        type="button"
        data-testid="button-delete-node"
        onClick={onDeleteSelected}
        className="w-full h-8.5 text-xs font-medium border border-destructive/30 bg-destructive/[0.04] rounded-xl text-destructive hover:bg-destructive/12 hover:border-destructive/50 transition-[transform,background-color,border-color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring flex items-center justify-center gap-1.5"
      >
        <Trash2 className="w-3.5 h-3.5" /> Delete Individual
      </button>
    </PanelShell>
  );
}
