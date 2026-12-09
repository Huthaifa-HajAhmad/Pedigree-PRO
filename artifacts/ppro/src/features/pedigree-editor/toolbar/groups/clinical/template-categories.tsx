import type { ReactNode } from "react";
import { AlertTriangle, BookOpen, Clock, LayoutTemplate, Plus, TrendingUp } from "lucide-react";

export interface TemplateCategory {
  id: string;
  label: string;
  icon: ReactNode;
}

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  { id: "all", label: "All Templates", icon: <LayoutTemplate className="w-4 h-4" /> },
  { id: "basic", label: "Basic Structures", icon: <BookOpen className="w-4 h-4" /> },
  { id: "consanguinity", label: "Consanguinity", icon: <AlertTriangle className="w-4 h-4" /> },
  { id: "inheritance", label: "Inheritance Patterns", icon: <TrendingUp className="w-4 h-4" /> },
  { id: "special", label: "Special Layouts", icon: <Clock className="w-4 h-4" /> },
  { id: "custom", label: "Custom Templates", icon: <Plus className="w-4 h-4" /> },
];
