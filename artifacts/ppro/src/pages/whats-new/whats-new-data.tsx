import type { ReactNode } from "react";

export interface ReleaseItem {
  title: string;
  body: ReactNode;
}

export interface ReleaseNote {
  version: string;
  date: string;
  /** "latest" marks the newest release. "faded" is used for the oldest one. */
  tone: "latest" | "standard" | "faded";
  items: ReleaseItem[];
}

/** Release notes, newest first. */
export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: "1.4.0",
    date: "August 2026",
    tone: "latest",
    items: [
      { title: "Line Crossing Bridges (Line Hopping)", body: "Added automatic intersection detection between vertical sibling drop lines and relationship lines, rendering clear visual arc jump bridges to prevent ambiguity." },
      { title: "Clinical Symbols (SAB & Stillbirth)", body: "Standardized Spontaneous Abortion (SAB) to a clinical triangle shape (Δ) and implemented sex-specific Stillbirth (SB) symbols with diagonal slashes and validation." },
      {
        title: "Multi-Family Generation Rails",
        body: (
          <>Independent connected-component Roman numeral generation rails (<code className="text-primary">I</code>, <code className="text-primary">II</code>, <code className="text-primary">III</code>) for workspaces containing multiple discrete families.</>
        ),
      },
      { title: "Cross-Tab Copy & Paste", body: "Seamlessly copy pedigree branches, subtrees, or individuals from one tab or project and paste into another while preserving relationships and clinical data." },
      { title: "Subtree Alignment & Spacing", body: "Added family-aware alignment guides and one-click equal horizontal distribution tools for sibling groups and founders." },
      { title: "Apache 2.0 Open-Source Release", body: "Full transition to open-source governance with zero-knowledge encrypted relay sharing, updated security disclosures, and HIPAA compliance mapping." },
    ],
  },
  {
    version: "1.3.5",
    date: "July 2026",
    tone: "standard",
    items: [
      { title: "Layout Spacing Controls", body: 'Added dynamic "Between Gen Gap" and "Sibship Drop Height" sliders to easily customize pedigree layouts with immediate, smooth live redraws on the canvas.' },
      { title: "Topological Layout Engine", body: "Upgraded the auto-layout engine to utilize topological Kahn sort longest-path layering, subtree-aware sibling spacing, and dynamic layout caching to prevent overlaps." },
      { title: "Visual Quadrant Shading Editor", body: 'Redesigned custom quadrant shading with a visual 2x2 grid segment selector, restricting segment customization strictly to the "Quadrant" shading style.' },
      { title: "Age in Months & Suffix Support", body: "Enabled typing custom age suffixes like months (`4m`). DOB calculator automatically outputs age in months (e.g. `3m`) for infants under 1 year." },
      { title: "Inbreeding Clinical Guidance", body: "Added an intuitive clinical information and evidence validation modal next to the Inbreeding Coefficients card, citing Wright (1922) and Bennett et al. (2021)." },
      { title: "UI & Accessibility Refinements", body: "Polished CSV/Spreadsheet warning contrast, added file upload extension hints (`.csv`/`.tsv`), and completed accessibility audits." },
    ],
  },
  {
    version: "1.3.0",
    date: "July 2026",
    tone: "standard",
    items: [
      { title: "Coefficient of Inbreeding ($F$)", body: "Added dynamic inbreeding calculation for the entire family tree, displaying Wright's path coefficients for consanguineous couples in the Risk sidebar." },
      { title: "Linkage/GATK PED File Support", body: "Introduced raw data exchange support for importing and exporting standard pedigree `.ped` files." },
      { title: "Custom Pedigree Templates", body: "Enabled saving any pedigree structure to local templates with custom names/descriptions and a confirmation-backed gallery view." },
      { title: "Dual-Phenotype Shading & Secondary Colors", body: "Refactored quadrant split-shading styles and added a secondary color picker tool inside the Properties Panel." },
      { title: "Interactive UI Polish & Wizard Stability", body: "Enhanced genotype input layouts, resolved wizard preview layout caching glitches, and prepended generation auto-labels in the risk panel." },
      { title: "Tauri Desktop Pinch Zoom & Native Support", body: "Resolved Windows trackpad pinch zoom consumption bugs and refined platform-specific configuration parity." },
    ],
  },
  {
    version: "1.2.5",
    date: "June 2026",
    tone: "standard",
    items: [
      { title: "Genotype Customization", body: "Custom font sizes, symbol offsets, and colors for mutant (+), wild-type (-), and separator (/) symbols dynamically rendered under nodes." },
      { title: "Segmented Panel Controls", body: "Upgraded Gender, Affection Status, and Genotype inputs to interactive segmented buttons with premium icons." },
      { title: "Interactive Onboarding Tour", body: "Feature walkthrough modal explaining shortcuts, validation alerts, risk calculations, and offline capabilities." },
      { title: "Canvas Layout Integration", body: "Cleaned up interface layouts by moving the TabBar inside the canvas area and aligning overlays with collapsible sidebars." },
      { title: "Skeuomorphic Planner Tabs", body: "Redesigned tab bar and canvas page with cream paper texture, stacked index-tab aesthetic, 3D gradients, white background, scaled-up sizing, and aligned corner radii." },
    ],
  },
  {
    version: "1.2.2",
    date: "June 2026",
    tone: "standard",
    items: [
      { title: "Cross-platform macOS build", body: "Full macOS build support — WebView2 zoom reset guarded with platform-specific compilation, cross-platform home directory resolution, and Windows-only DLLs moved to platform-specific config." },
      { title: "Pedigree Wizard", body: "Guided step-by-step wizard for creating family pedigrees, accessible from the toolbar." },
      { title: "Onboarding flow", body: "New users see a guided setup screen instead of a blank app." },
      { title: "Profile danger zone", body: "Delete profiles with confirmation dialog and key revocation warning." },
      { title: "Sibling spacing", body: "New evenOutSiblingSpacing algorithm and spouse placement optimization for cleaner layouts." },
      { title: "Canvas UX", body: "Click canvas background to clear selection and close panels." },
    ],
  },
  {
    version: "1.2.0",
    date: "June 2026",
    tone: "standard",
    items: [
      { title: "Unified Sidebar", body: "Merged version timeline scrubber and session history list into one seamless, vertical panel." },
      { title: "Visual Diff Engine", body: "Highlight additions, deletions, and modifications directly on the pedigree canvas during session previews." },
      { title: "Minimap Enhancements", body: "Optimized edge drawings, eliminated gap spacing, and added layout overflow clipping." },
    ],
  },
  {
    version: "1.1.0",
    date: "May 2026",
    tone: "faded",
    items: [
      { title: "Accessibility Benchmarks", body: "Implemented axe-core accessibility checks, full keyboard navigation, and semantic ARIA labeling." },
    ],
  },
];
