import {
  LayoutTemplate,
  TrendingUp,
  AlertTriangle,
  BookOpen,
  Clock,
  Plus,
  Trash2,
  ArrowLeft,
  Info,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getTemplateSvg } from "./template-thumbnails";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type {
  CanvasData,
  PedigreeAnnotation,
  PedigreeEdge,
  PedigreeNode,
} from "@/features/pedigree-editor/canvas/types";
import {
  type TemplateOption,
  deleteCustomTemplate,
  getTemplateOptions,
  initCustomTemplates,
  saveCustomTemplate,
  subscribeCustomTemplates,
} from "@/features/pedigree-editor/utils/templates";

export interface TemplateLibraryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templates: readonly TemplateOption[];
  buildTemplate: (key: string) => CanvasData;
  updateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
  canvasNodes: PedigreeNode[];
  canvasEdges: PedigreeEdge[];
  canvasAnnotations?: PedigreeAnnotation[];
}

const CATEGORIES: ReadonlyArray<{ id: string; label: string; icon: React.ReactNode }> = [
  { id: "all", label: "All Templates", icon: <LayoutTemplate className="w-4 h-4 shrink-0" /> },
  { id: "basic", label: "Basic Structures", icon: <BookOpen className="w-4 h-4 shrink-0" /> },
  { id: "consanguinity", label: "Consanguinity", icon: <AlertTriangle className="w-4 h-4 shrink-0" /> },
  { id: "inheritance", label: "Inheritance Patterns", icon: <TrendingUp className="w-4 h-4 shrink-0" /> },
  { id: "special", label: "Special Layouts", icon: <Clock className="w-4 h-4 shrink-0" /> },
  { id: "custom", label: "Custom Templates", icon: <Plus className="w-4 h-4 shrink-0" /> },
];

export function TemplateLibraryDialog({
  open,
  onOpenChange,
  templates,
  buildTemplate,
  updateCanvas,
  canvasNodes,
  canvasEdges,
  canvasAnnotations = [],
}: TemplateLibraryDialogProps) {
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [selectedTemplateKey, setSelectedTemplateKey] = useState<string | null>(null);
  const [pendingReplaceConfirm, setPendingReplaceConfirm] = useState(false);
  const [pendingDeleteKey, setPendingDeleteKey] = useState<string | null>(null);
  const [customTemplatesVersion, setCustomTemplatesVersion] = useState(0);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateDesc, setNewTemplateDesc] = useState("");

  useEffect(() => {
    if (!open) return;
    const unsub = subscribeCustomTemplates(() => {
      setCustomTemplatesVersion((prev) => prev + 1);
    });
    void initCustomTemplates().then(() => {
      setCustomTemplatesVersion((prev) => prev + 1);
    });
    return unsub;
  }, [open]);

  const currentTemplates = useMemo(() => {
    void customTemplatesVersion;
    return getTemplateOptions();
  }, [customTemplatesVersion]);

  const filteredTemplates = currentTemplates.filter((tpl: TemplateOption) => {
    if (activeCategory === "all") return true;
    return tpl.category === activeCategory;
  });

  const activeCategoryLabel = CATEGORIES.find((c) => c.id === activeCategory)?.label ?? "All Templates";
  const selectedTemplate = selectedTemplateKey
    ? (currentTemplates.find((tpl) => tpl.key === selectedTemplateKey) ?? null)
    : null;

  const resetModalState = () => {
    setSelectedTemplateKey(null);
    setPendingReplaceConfirm(false);
    setPendingDeleteKey(null);
    setShowSaveForm(false);
    setNewTemplateName("");
    setNewTemplateDesc("");
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetModalState();
    }
    onOpenChange(nextOpen);
  };

  const handleLoadReplace = (key: string) => {
    const data = buildTemplate(key);
    updateCanvas(() => data);
    handleOpenChange(false);
  };

  const handleLoadAppend = (key: string) => {
    const tplData = buildTemplate(key);
    if (tplData.nodes.length === 0) return;

    updateCanvas((prev) => {
      const maxX = prev.nodes.length > 0 ? Math.max(...prev.nodes.map((n) => n.x)) : 0;
      const minTemplateX = Math.min(...tplData.nodes.map((n) => n.x));
      const shiftX = (prev.nodes.length > 0 ? maxX + 150 : 0) - minTemplateX;
      const twinPrefix = `append_${Date.now()}_`;

      const shiftedNodes = tplData.nodes.map((n) => ({
        ...n,
        x: Math.round(n.x + shiftX),
      }));
      const namespacedEdges = tplData.edges.map((edge) =>
        edge.twinGroup ? { ...edge, twinGroup: `${twinPrefix}${edge.twinGroup}` } : edge,
      );
      const shiftedAnnotations = (tplData.annotations || []).map((a) =>
        typeof a.x === "number" ? { ...a, x: Math.round(a.x + shiftX) } : a,
      );

      return {
        nodes: [...prev.nodes, ...shiftedNodes],
        edges: [...prev.edges, ...namespacedEdges],
        annotations: [...(prev.annotations || []), ...shiftedAnnotations],
      };
    });

    handleOpenChange(false);
  };

  const handleSaveCustomTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newTemplateName.trim();
    if (!trimmedName || canvasNodes.length === 0) return;
    saveCustomTemplate(trimmedName, newTemplateDesc.trim() || "Custom pedigree template", {
      nodes: canvasNodes,
      edges: canvasEdges,
      annotations: canvasAnnotations,
    });
    setActiveCategory("custom");
    setShowSaveForm(false);
    setNewTemplateName("");
    setNewTemplateDesc("");
  };

  const isCanvasEmpty = canvasNodes.length === 0;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-5xl p-0 gap-0 overflow-hidden flex flex-col md:flex-row h-[min(38rem,calc(100dvh-2rem))]">
        {/* Left Sidebar */}
        <aside className="w-full md:w-[280px] bg-sidebar border-b md:border-b-0 md:border-r border-border p-5 flex flex-col justify-between gap-4 shrink-0 overflow-y-auto">
          {selectedTemplateKey === null ? (
            <div className="space-y-5">
              <div className="pr-12 md:pr-0">
                <DialogTitle>Template Library</DialogTitle>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Clinical reference structures ready to place on your canvas.
                </p>
              </div>

              <nav className="space-y-1" aria-label="Template categories">
                {CATEGORIES.map((cat) => {
                  const active = activeCategory === cat.id;
                  return (
                    <button
                      type="button"
                      key={cat.id}
                      aria-current={active ? "true" : undefined}
                      onClick={() => {
                        setActiveCategory(cat.id);
                        setPendingDeleteKey(null);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded-lg transition-colors text-left cursor-pointer ${
                        active
                          ? "bg-primary/10 text-primary font-semibold"
                          : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      {cat.icon}
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="rounded-lg border border-border bg-card p-3 text-[11px] leading-relaxed text-muted-foreground flex items-start gap-2">
                <Info className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {isCanvasEmpty
                    ? "Select any template to load it directly onto your empty canvas."
                    : "Select a template to either add it alongside your current family or replace the canvas."}
                </span>
              </div>

              <div className="pt-4 border-t border-border space-y-2">
                {!showSaveForm ? (
                  <>
                    <button
                      type="button"
                      disabled={isCanvasEmpty}
                      title={
                        isCanvasEmpty
                          ? "Add at least one individual to the canvas to save a custom template"
                          : "Save the current pedigree canvas as a reusable template"
                      }
                      onClick={() => {
                        setNewTemplateName("");
                        setNewTemplateDesc("");
                        setShowSaveForm(true);
                      }}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-border bg-card hover:bg-muted text-foreground disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Save Current as Template</span>
                    </button>
                    {isCanvasEmpty && (
                      <p className="text-[11px] text-muted-foreground leading-snug">
                        Add at least one individual on the canvas before saving a template.
                      </p>
                    )}
                  </>
                ) : (
                  <form
                    onSubmit={handleSaveCustomTemplate}
                    className="space-y-3 p-3 bg-card border border-border rounded-lg text-left"
                  >
                    <h3 className="text-xs font-semibold text-foreground">New Custom Template</h3>
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <label
                          htmlFor="custom-template-name"
                          className="text-[11px] font-medium text-muted-foreground block"
                        >
                          Template Name
                        </label>
                        <input
                          id="custom-template-name"
                          type="text"
                          placeholder="e.g. Cascade BRCA1 Trio"
                          value={newTemplateName}
                          onChange={(e) => setNewTemplateName(e.target.value)}
                          className="w-full bg-background border border-border rounded-md px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-primary"
                        />
                      </div>
                      <div className="space-y-1">
                        <label
                          htmlFor="custom-template-desc"
                          className="text-[11px] font-medium text-muted-foreground block"
                        >
                          Description
                        </label>
                        <textarea
                          id="custom-template-desc"
                          placeholder="Optional clinical notes"
                          value={newTemplateDesc}
                          onChange={(e) => setNewTemplateDesc(e.target.value)}
                          rows={2}
                          className="w-full bg-background border border-border rounded-md px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-primary resize-none"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      Stored encrypted locally. Remove identifying patient labels before saving as a reusable template.
                    </p>
                    <div className="flex gap-2 justify-end">
                      <Button type="button" variant="outline" size="sm" onClick={() => setShowSaveForm(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" size="sm" disabled={!newTemplateName.trim()}>
                        Save
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="pr-12 md:pr-0">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTemplateKey(null);
                    setPendingReplaceConfirm(false);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground mb-2 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Back to categories</span>
                </button>
                <DialogTitle>Insert Template</DialogTitle>
                {selectedTemplate && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Selected: <span className="font-medium text-foreground">{selectedTemplate.name}</span>
                  </p>
                )}
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => handleLoadAppend(selectedTemplateKey)}
                  className="w-full flex items-start gap-3 p-3 rounded-lg border border-border bg-card hover:bg-muted text-left transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="text-xs font-semibold text-foreground">Add Side-by-Side</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                      Keep existing work and place this template to the right as a separate family.
                    </div>
                  </div>
                </button>

                {!pendingReplaceConfirm ? (
                  <button
                    type="button"
                    onClick={() => setPendingReplaceConfirm(true)}
                    className="w-full flex items-start gap-3 p-3 rounded-lg border border-destructive/30 bg-destructive/5 hover:bg-destructive/10 text-left transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 text-destructive shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <div className="text-xs font-semibold text-destructive">Replace Pedigree</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                        Clear the current canvas and load this template at the origin.
                      </div>
                    </div>
                  </button>
                ) : (
                  <div className="p-3 rounded-lg border border-destructive/40 bg-destructive/5 space-y-2.5 text-left">
                    <div className="text-xs font-semibold text-destructive">Confirm Canvas Replace</div>
                    <p className="text-[11px] text-muted-foreground leading-snug">
                      This replaces all current individuals and edges on the canvas.
                    </p>
                    <div className="flex items-center justify-end gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => setPendingReplaceConfirm(false)}>
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => handleLoadReplace(selectedTemplateKey)}
                      >
                        Confirm Replace
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <div className="text-[11px] text-muted-foreground leading-relaxed rounded-lg border border-border bg-card p-3">
                Once added side-by-side, you can connect individuals between trees using the linking tools.
              </div>
            </div>
          )}

          <p className="text-[11px] text-muted-foreground leading-relaxed hidden md:block">
            Templates run locally on your device. Custom templates are encrypted in local storage.
          </p>
        </aside>

        {/* Right Pane: Template Cards Grid */}
        <div className="flex-1 p-6 flex flex-col overflow-y-auto min-h-0 bg-card">
          <div className="pr-12 pb-4 border-b border-border">
            <h3 className="text-sm font-semibold text-foreground">{activeCategoryLabel}</h3>
            <DialogDescription className="mt-0.5">
              Select a clinical pedigree structure to insert or load onto the canvas.
            </DialogDescription>
          </div>

          {filteredTemplates.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12">
              <div className="max-w-xs text-center space-y-1.5 border border-dashed border-border rounded-xl p-6 bg-muted/30">
                <p className="text-xs font-semibold text-foreground">No custom templates saved</p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Build a pedigree on the canvas and click Save Current as Template to store it here.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4">
              {filteredTemplates.map((tpl: TemplateOption) => {
                const isSelected = selectedTemplateKey === tpl.key;
                const isPendingDelete = pendingDeleteKey === tpl.key;
                const isCustom = tpl.key.startsWith("custom_");

                return (
                  <div key={tpl.key} className="relative group">
                    <button
                      type="button"
                      onClick={() => {
                        setPendingDeleteKey(null);
                        if (isCanvasEmpty) {
                          handleLoadReplace(tpl.key);
                        } else {
                          setSelectedTemplateKey(tpl.key);
                          setPendingReplaceConfirm(false);
                        }
                      }}
                      className={`w-full flex flex-col items-center justify-between p-4 rounded-xl border bg-card transition-colors text-center h-44 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        isSelected
                          ? "border-primary ring-1 ring-primary/30 bg-primary/5"
                          : "border-border hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex-1 flex items-center justify-center p-2 rounded-lg bg-muted/40 w-full overflow-hidden">
                        {getTemplateSvg(tpl.key)}
                      </div>
                      <div className="mt-3 w-full">
                        <h4 className="text-xs font-semibold text-foreground truncate">{tpl.name}</h4>
                        <p className="text-[11px] text-muted-foreground leading-snug mt-0.5 line-clamp-2">{tpl.desc}</p>
                      </div>
                    </button>

                    {isCustom && !isPendingDelete && (
                      <button
                        type="button"
                        title="Delete custom template"
                        aria-label={`Delete custom template ${tpl.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setPendingDeleteKey(tpl.key);
                        }}
                        className="absolute top-2.5 right-2.5 p-1.5 rounded-md bg-card hover:bg-destructive/10 text-muted-foreground hover:text-destructive border border-border opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 transition-opacity duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}

                    {isCustom && isPendingDelete && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-card px-2.5 py-2"
                      >
                        <span className="text-[11px] font-medium text-destructive truncate">Delete template?</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-6 px-2 text-[11px]"
                            onClick={() => setPendingDeleteKey(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            className="h-6 px-2 text-[11px]"
                            onClick={() => {
                              deleteCustomTemplate(tpl.key);
                              if (selectedTemplateKey === tpl.key) {
                                setSelectedTemplateKey(null);
                                setPendingReplaceConfirm(false);
                              }
                              setPendingDeleteKey(null);
                            }}
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
