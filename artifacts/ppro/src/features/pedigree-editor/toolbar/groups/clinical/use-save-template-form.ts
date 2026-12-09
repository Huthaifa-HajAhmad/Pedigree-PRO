import { useState } from "react";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { saveCustomTemplate } from "@/features/pedigree-editor/utils/templates";

interface UseSaveTemplateFormOptions {
  canvasNodes: PedigreeNode[];
  canvasEdges: PedigreeEdge[];
  onSaved: () => void;
}

/** State and actions for the "Save Current as Template" form. */
export function useSaveTemplateForm({ canvasNodes, canvasEdges, onSaved }: UseSaveTemplateFormOptions) {
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateDesc, setNewTemplateDesc] = useState("");

  const openForm = () => {
    setNewTemplateName("");
    setNewTemplateDesc("");
    setShowSaveForm(true);
  };

  const closeForm = () => setShowSaveForm(false);

  const save = () => {
    saveCustomTemplate(newTemplateName.trim(), newTemplateDesc.trim() || "Custom user template", { nodes: canvasNodes, edges: canvasEdges, annotations: [] });
    onSaved();
    setShowSaveForm(false);
  };

  return { showSaveForm, newTemplateName, setNewTemplateName, newTemplateDesc, setNewTemplateDesc, openForm, closeForm, save };
}
