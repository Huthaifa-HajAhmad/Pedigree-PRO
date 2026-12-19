export interface ReleaseEntry {
  title: string;
  tag?: "Editor & UI" | "Clinical" | "Security" | "Export & Sync";
  description: import("react").ReactNode;
}

export interface ReleaseSection {
  version: string;
  date: string;
  isLatest?: boolean;
  summary?: string;
  entries: ReleaseEntry[];
}

export const RELEASE_SINCE_1_5_1: ReleaseSection = {
  version: "New since 1.5.1",
  date: "December 2026",
  isLatest: true,
  summary: "A bilingual family interview, a new look across the app, and clearer charts and reports.",
  entries: [
    {
      title: "Family Interview Studio",
      tag: "Clinical",
      description:
        "Build a pedigree while the family talks, in English or Arabic, with questions that adapt to the answers, relationship tracing and a consistency review.",
    },
    {
      title: "Select Two People",
      tag: "Editor & UI",
      description:
        "Shift-click (or long press on a tablet) a second person to see how the two are related, link them as a couple, set them together, separated or divorced, add their child, or mark siblings as twins.",
    },
    {
      title: "Symptom Suggestions That Work Offline",
      tag: "Clinical",
      description:
        "Adding a feature in the interview now suggests standard terms from the Human Phenotype Ontology (HPO, release v2026-12-09). Nothing you type leaves your device.",
    },
    {
      title: "Some risk results differ from 1.5.1",
      tag: "Clinical",
      description:
        "In recessive mode an affected parent now always passes the variant on, and an unaffected parent whose own parents are both carriers counts as a 2 in 3 carrier. People with unknown status are no longer treated as unaffected. Uncle–niece and aunt–nephew couples are accepted, with a warning.",
    },
    {
      title: "Dashed Relatives Are Explained",
      tag: "Clinical",
      description:
        "Relatives the interview drew but has not asked about are left out of risk results and exports. A note says how many are left. Recording anything about one makes them a normal relative.",
    },
    {
      title: "A New Look and a Family Chart on the Dashboard",
      tag: "Editor & UI",
      description:
        "Calmer colours, round buttons and matching fields and dropdowns in light and dark mode. On wide screens, selecting a pedigree shows its chart, saved versions and structure issues beside the list.",
    },
    {
      title: "Quick Search",
      tag: "Editor & UI",
      description: "Press Ctrl+K (Cmd+K on a Mac) to open any pedigree or patient.",
    },
    {
      title: "One-Click Fixes for Bent Lines",
      tag: "Editor & UI",
      description:
        "A line that cannot go straight down to a child gets a faint highlight. Click it to see the fixes that work for it. Pinned people no longer move during automatic layout.",
    },
    {
      title: "Easier First Steps",
      tag: "Editor & UI",
      description:
        "First-run setup is one screen. The feature tour is replaced by a panel on the empty chart with a keyboard and trackpad guide.",
    },
    {
      title: "Faster Large Charts",
      tag: "Editor & UI",
      description: "Dragging, panning, automatic layout and risk results are much quicker on large families.",
    },
    {
      title: "Arabic in PDF Reports",
      tag: "Export & Sync",
      description:
        "Arabic names, titles and notes now print correctly. The clinical report identifies people by their diagram label and gives each person's relationship to the proband in English and Arabic.",
    },
    {
      title: "Clearer Messages for Shared Links",
      tag: "Export & Sync",
      description:
        "A link locked for someone else, an expired link and a lost connection now each say so, instead of showing an empty chart or a technical error.",
    },
  ],
};
