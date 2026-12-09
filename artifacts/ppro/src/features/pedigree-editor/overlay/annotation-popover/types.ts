import type { PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";

/** Saves changes to the annotation being edited. Only the fields passed in change. */
export type UpdateAnnotation = (updates: Partial<PedigreeAnnotation>) => void;
