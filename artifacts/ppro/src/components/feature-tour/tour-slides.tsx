import type { ReactNode } from "react";
import { ShieldAlert, Sparkles, Plus, Activity, Grid } from "lucide-react";

export interface TourSlide {
  title: string;
  desc: string;
  icon: ReactNode;
  color: string;
  bgColor: string;
  features: { title: string; desc: string }[];
}

export const TOUR_SLIDES: TourSlide[] = [
  {
    title: "Welcome to the Canvas Editor",
    desc: "Learn how to use the editor toolbar and canvas interaction tools to build family trees quickly.",
    icon: <Sparkles className="w-8 h-8 text-primary animate-pulse" />,
    color: "text-primary",
    bgColor: "bg-primary/10",
    features: [
      { title: "Dynamic Canvas", desc: "Zoom with trackpad pinch or Ctrl + mouse wheel, drag the canvas while holding Space, or toggle snap guides." },
      { title: "Version Timeline", desc: "Save historical drafts with the save button or auto-saving, and restore them using the Version Timeline." },
      { title: "Canvas Settings", desc: "Customize node border colors, default spacing gaps, and toggle generation labels in the Canvas Settings sidebar." }
    ]
  },
  {
    title: "Tool: Adding Symbols",
    desc: "Use the left-most group of tools on the toolbar to add nodes or customize patient phenotypes.",
    icon: <Plus className="w-8 h-8 text-indigo-500" />,
    color: "text-indigo-500",
    bgColor: "bg-indigo-500/10",
    features: [
      { title: "Symbol Quick-Add", desc: "Click Male, Female, or Unknown to place a node, or use keybinds: M (Male), F (Female), U (Unknown sex), S (Spontaneous Abortion)." },
      { title: "Clinical Status", desc: "Select a node to toggle Affected, Carrier, Deceased, or Proband status from the Properties sidepanel." },
      { title: "Quick Annotations", desc: "Double-click any empty canvas space to create a text annotation, or drag to position them relative to nodes." }
    ]
  },
  {
    title: "Tool: Linking Relationships",
    desc: "Toggle relationship linking modes on the toolbar to create couple or parent-child lines.",
    icon: <Activity className="w-8 h-8 text-teal-500" />,
    color: "text-teal-500",
    bgColor: "bg-teal-500/10",
    features: [
      { title: "Connection Tool", desc: "Select a link type (Couple, Parent-Child, Consanguinity) and click the source and destination symbols." },
      { title: "Twin Tool", desc: "Click the Twin button, select two siblings, and designate them as Identical or Fraternal twins." },
      { title: "Keyboard Linking", desc: "Hold Ctrl and drag from one symbol to another to quickly draw relationship lines." }
    ]
  },
  {
    title: "Tool: Layout & Spacing",
    desc: "Use smart layout tools on the toolbar to align coordinates and resolve node overlaps automatically.",
    icon: <Grid className="w-8 h-8 text-amber-500" />,
    color: "text-amber-500",
    bgColor: "bg-amber-500/10",
    features: [
      { title: "Auto-Layout", desc: "Click the 'Auto-Layout' button (or press `L`) to re-arrange nodes cleanly according to clinical standards." },
      { title: "Live Layout", desc: "Enable 'Live Layout' from settings to automatically re-route and position symbols as you draw." },
      { title: "Generation Rail", desc: "Drag the vertical Roman numeral rail on the left to adjust horizontal positioning offset." }
    ]
  },
  {
    title: "Tool: Diagnostics & Sharing",
    desc: "Analyze pedigree health and collaborate securely using clinical panel options.",
    icon: <ShieldAlert className="w-8 h-8 text-emerald-500" />,
    color: "text-emerald-500",
    bgColor: "bg-emerald-500/10",
    features: [
      { title: "Validation Panel", desc: "Check real-time clinical errors (e.g. gender conflicts, generational cycles) and focus directly on problem nodes." },
      { title: "Risk Calculator", desc: "Select any node as an index patient to compute Autosomal Dominant or Recessive inheritance risk probabilities." },
      { title: "Secure Sharing", desc: "Hybrid-encrypt pedigrees via zero-knowledge relay links or export reports in PDF, PPTX, PNG, and native formats." }
    ]
  }
];
