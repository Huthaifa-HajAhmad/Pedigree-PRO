import { useMemo, useState } from "react";
import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { deleteCustomTemplate, getTemplateOptions, type TemplateOption } from "@/features/pedigree-editor/utils/templates";
import { shiftTemplateBesideCanvas } from "./append-template";
import { useSaveTemplateForm } from "./use-save-template-form";

interface UseTemplateGalleryOptions {
  templates: readonly TemplateOption[];
  buildTemplate: (key: string) => CanvasData;
  updateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
  canvasNodes: PedigreeNode[];
  canvasEdges: PedigreeEdge[];
  setShowTemplates: (v: boolean) => void;
}

/** Adds the placed template's nodes, edges and annotations after the ones already on the canvas. */
function appendToCanvas(prev: CanvasData, placed: CanvasData): CanvasData {
  return {
    nodes: [...prev.nodes, ...placed.nodes],
    edges: [...prev.edges, ...placed.edges],
    annotations: [...(prev.annotations || []), ...(placed.annotations || [])],
  };
}

/** State and actions behind the template gallery dialog. */
export function useTemplateGallery({
  templates, buildTemplate, updateCanvas, canvasNodes, canvasEdges, setShowTemplates,
}: UseTemplateGalleryOptions) {
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [selectedTemplateKey, setSelectedTemplateKey] = useState<string | null>(null);
  const [customTemplatesCount, setCustomTemplatesCount] = useState(0);
  const bumpCustomTemplates = () => setCustomTemplatesCount((prev) => prev + 1);

  const currentTemplates = useMemo(() => getTemplateOptions(), [templates, customTemplatesCount]);
  const filteredTemplates = currentTemplates.filter((tpl: TemplateOption) => activeCategory === "all" || tpl.category === activeCategory);

  const saveForm = useSaveTemplateForm({
    canvasNodes,
    canvasEdges,
    onSaved: () => {
      bumpCustomTemplates();
      setActiveCategory("custom");
    },
  });

  const closeGallery = () => { setShowTemplates(false); setSelectedTemplateKey(null); };

  const loadReplace = (key: string) => {
    const data = buildTemplate(key);
    updateCanvas(() => data);
    closeGallery();
  };

  const loadAppend = (key: string) => {
    const tplData = buildTemplate(key);
    if (tplData.nodes.length === 0) return;
    const placed = shiftTemplateBesideCanvas(canvasNodes, tplData);
    updateCanvas((prev) => appendToCanvas(prev, placed));
    closeGallery();
  };

  const deleteTemplate = (key: string) => {
    deleteCustomTemplate(key);
    bumpCustomTemplates();
  };

  return {
    activeCategory, setActiveCategory,
    selectedTemplateKey, setSelectedTemplateKey,
    filteredTemplates, saveForm,
    closeGallery, loadReplace, loadAppend, deleteTemplate,
  };
}

export type TemplateGallery = ReturnType<typeof useTemplateGallery>;
