import { Heart, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { getAppVersion } from "@/lib/version";

interface ReleaseEntry {
  title: string;
  tag?: "Editor & UI" | "Clinical" | "Security" | "Export & Sync";
  description: ReactNode;
}

interface ReleaseSection {
  version: string;
  date: string;
  isLatest?: boolean;
  summary?: string;
  entries: ReleaseEntry[];
}

const CODE_CLS = "font-mono text-[11px] px-1 py-0.5 rounded bg-muted text-foreground";

const TAG_STYLES: Record<NonNullable<ReleaseEntry["tag"]>, string> = {
  "Editor & UI": "bg-primary/10 text-primary border-primary/20",
  Clinical: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
  Security: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
  "Export & Sync": "bg-muted text-muted-foreground border-border/70",
};

const CHANGELOG_RELEASES: ReleaseSection[] = [
  {
    version: "Upcoming · Post-1.4.0 Updates",
    date: "December 2026",
    isLatest: true,
    summary: "Workspace redesign, editor ergonomics, clinical risk hardening, and cross-runtime reliability.",
    entries: [
      {
        title: "Redesigned Clinical Dashboard & Profile Dock",
        tag: "Editor & UI",
        description:
          "Rebuilt the dashboard around recent pedigrees with miniature clinical glyphs, linked patient badges, node/version metrics, direct pedigree creation and file import, a deduplicated human-readable activity timeline, and an interactive sidebar profile menu with one-click sharing key copy and Light/Dark switching.",
      },
      {
        title: "Node Appearance & Properties Side Panel Redesign",
        tag: "Editor & UI",
        description:
          "Introduced a live miniature clinical SVG symbol preview, unified vivid and pastel swatch palettes, interactive 2×2 quadrant toggles, dual-split color swapping, and human-readable pedigree labels replacing raw internal node identifiers.",
      },
      {
        title: "Canvas Tabs, Context Menu, Add Siblings & Multi-Select",
        tag: "Editor & UI",
        description:
          "Redesigned the canvas tab dock and pedigree switcher, compacted the node context menu with quadrant-aware viewport placement and inline quick fill swatches, streamlined the Add Siblings dialog with an interactive birth-order strip and sibling respacing, added a clear-date action to the date picker, and fixed Ctrl/Cmd/Shift multi-selection.",
      },
      {
        title: "Cascading Descendant Drag & Generation Rail Sync",
        tag: "Editor & UI",
        description:
          "Dragging couples now smoothly cascades visual offsets to all descendants, aligns newly created parent vertical placement, and keeps generation rails synchronized during live edits.",
      },
      {
        title: "Clinical Genetics & Validation Hardening",
        tag: "Clinical",
        description:
          "Hardened kinship DP and Mendelian risk calculations, added ancestor-BFS detection rejecting unsupported incestuous unions with clear import drop summaries, restricted genotype italics strictly to written gene names, improved accessible sex controls, and prevented self-loops during bulk couple creation.",
      },
      {
        title: "Export Fidelity (PPTX, PED & Annotations)",
        tag: "Export & Sync",
        description:
          "Restored node geometry and detail in PowerPoint exports, emitted valid unique individual identifiers in Linkage PED exports, preserved unanchored free-floating annotations in custom templates, and removed empty prefixes on free annotations.",
      },
      {
        title: "3-Way IPC Parity, Provenance & Vault Recovery",
        tag: "Security",
        description: (
          <>
            Enforced exact command parity across Tauri desktop and browser backends, verified raw-payload{" "}
            <code className={CODE_CLS}>.ppro</code> Ed25519 signatures prior to schema normalization, sealed persisted
            share secrets, added race-safe canvas persistence and recoverable desktop restore/rekey/erase workflows, and
            enabled Perl/OpenSSL-free encrypted SQLite builds.
          </>
        ),
      },
    ],
  },
  {
    version: "Version 1.4.0",
    date: "August 2026",
    entries: [
      {
        title: "Line Crossing Bridges (Line Hopping)",
        description:
          "Added automatic intersection detection between vertical sibling drop lines and relationship lines, rendering clear visual arc jump bridges to prevent ambiguity.",
      },
      {
        title: "Clinical Symbols (SAB & Stillbirth)",
        description:
          "Standardized Spontaneous Abortion (SAB) to a clinical triangle shape (Δ) and implemented sex-specific Stillbirth (SB) symbols with diagonal slashes and validation.",
      },
      {
        title: "Multi-Family Generation Rails",
        description: (
          <>
            Independent connected-component Roman numeral generation rails (<code className={CODE_CLS}>I</code>,{" "}
            <code className={CODE_CLS}>II</code>, <code className={CODE_CLS}>III</code>) for workspaces containing
            multiple discrete families.
          </>
        ),
      },
      {
        title: "Cross-Tab Copy & Paste",
        description:
          "Seamlessly copy pedigree branches, subtrees, or individuals from one tab or project and paste into another while preserving relationships and clinical data.",
      },
      {
        title: "Subtree Alignment & Spacing",
        description:
          "Added family-aware alignment guides and one-click equal horizontal distribution tools for sibling groups and founders.",
      },
      {
        title: "Apache 2.0 Open-Source Release",
        description:
          "Full transition to open-source governance with zero-knowledge encrypted relay sharing, updated security disclosures, and HIPAA compliance mapping.",
      },
    ],
  },
  {
    version: "Version 1.3.5",
    date: "July 2026",
    entries: [
      {
        title: "Layout Spacing Controls",
        description:
          'Added dynamic "Between Gen Gap" and "Sibship Drop Height" sliders to customize pedigree layouts with immediate live redraws on the canvas.',
      },
      {
        title: "Topological Layout Engine",
        description:
          "Upgraded the auto-layout engine to utilize topological Kahn sort longest-path layering, subtree-aware sibling spacing, and dynamic layout caching to prevent overlaps.",
      },
      {
        title: "Visual Quadrant Shading Editor",
        description:
          'Redesigned custom quadrant shading with a visual 2×2 grid segment selector, restricting segment customization strictly to the "Quadrant" shading style.',
      },
      {
        title: "Age in Months & Suffix Support",
        description: (
          <>
            Enabled typing custom age suffixes like months (<code className={CODE_CLS}>4m</code>). The DOB calculator
            automatically outputs age in months (e.g., <code className={CODE_CLS}>3m</code>) for infants under 1 year.
          </>
        ),
      },
      {
        title: "Inbreeding Clinical Guidance",
        description:
          "Added a clinical information and evidence validation modal next to the Inbreeding Coefficients card, citing Wright (1922) and Bennett et al. (2021).",
      },
      {
        title: "UI & Accessibility Refinements",
        description: (
          <>
            Polished CSV/Spreadsheet warning contrast, added file upload extension hints (
            <code className={CODE_CLS}>.csv</code> / <code className={CODE_CLS}>.tsv</code>), and completed
            accessibility audits.
          </>
        ),
      },
    ],
  },
  {
    version: "Version 1.3.0",
    date: "July 2026",
    entries: [
      {
        title: "Coefficient of Inbreeding",
        description: (
          <>
            Added dynamic inbreeding coefficient (<em>F</em>) calculation for the entire family tree, displaying
            Wright&apos;s path coefficients for consanguineous couples in the Risk sidebar.
          </>
        ),
      },
      {
        title: "Linkage / GATK PED File Support",
        description: (
          <>
            Introduced bi-directional import and export support for standard pedigree{" "}
            <code className={CODE_CLS}>.ped</code> files.
          </>
        ),
      },
      {
        title: "Custom Pedigree Templates",
        description:
          "Enabled saving any pedigree structure to local templates with custom names/descriptions and a confirmation-backed gallery view.",
      },
      {
        title: "Dual-Phenotype Shading & Secondary Colors",
        description:
          "Refactored quadrant split-shading styles and added a secondary color picker tool inside the Properties panel.",
      },
      {
        title: "Interactive UI Polish & Wizard Stability",
        description:
          "Enhanced genotype input layouts, resolved wizard preview layout caching glitches, and prepended generation auto-labels in the risk panel.",
      },
      {
        title: "Tauri Desktop Pinch Zoom & Native Support",
        description:
          "Resolved Windows trackpad pinch zoom consumption bugs and refined platform-specific configuration parity.",
      },
    ],
  },
  {
    version: "Version 1.2.5",
    date: "June 2026",
    entries: [
      {
        title: "Genotype Customization",
        description:
          "Custom font sizes, symbol offsets, and colors for mutant (+), wild-type (-), and separator (/) symbols dynamically rendered under nodes.",
      },
      {
        title: "Segmented Panel Controls",
        description:
          "Upgraded Gender, Affection Status, and Genotype inputs to interactive segmented buttons with clinical icons.",
      },
      {
        title: "Interactive Onboarding Tour",
        description:
          "Feature walkthrough modal explaining shortcuts, validation alerts, risk calculations, and offline capabilities.",
      },
      {
        title: "Canvas Layout Integration",
        description:
          "Moved the TabBar inside the canvas area and aligned overlays with collapsible sidebars for a cleaner workspace.",
      },
    ],
  },
  {
    version: "Version 1.2.2",
    date: "June 2026",
    entries: [
      {
        title: "Cross-Platform macOS Build",
        description:
          "Full macOS build support with platform-guarded WebView2 zoom resets and cross-platform home directory resolution.",
      },
      {
        title: "Pedigree Wizard & Onboarding",
        description:
          "Guided step-by-step wizard for creating family pedigrees and a first-run setup flow for new clinician profiles.",
      },
      {
        title: "Profile Danger Zone & Sibling Spacing",
        description:
          "Added confirmation-backed profile deletion with key revocation warnings, sibling spacing optimization, and click-background deselection.",
      },
    ],
  },
  {
    version: "Version 1.2.0",
    date: "June 2026",
    entries: [
      {
        title: "Unified Version Timeline & Visual Diff Engine",
        description:
          "Consolidated version scrubber and session history into a single sidebar with direct canvas delta highlighting and clipped minimap bounds.",
      },
    ],
  },
  {
    version: "Version 1.1.0",
    date: "May 2026",
    entries: [
      {
        title: "Accessibility Benchmarks",
        description:
          "Implemented axe-core automated accessibility checks, full keyboard navigation, and semantic ARIA labeling.",
      },
    ],
  },
];

export default function WhatsNewPage() {
  return (
    <section className="max-w-3xl mx-auto px-5 sm:px-7 py-6 sm:py-8 space-y-8">
      <header className="flex items-start justify-between gap-4 border-b border-border/70 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
            <Sparkles className="w-4.5 h-4.5 text-primary" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">What&apos;s New</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Release history, clinical improvements, and platform updates in Pedigree PRO
            </p>
          </div>
        </div>
        <span className="font-mono text-[11px] text-muted-foreground bg-muted/70 border border-border/70 px-2 py-1 rounded-md shrink-0 tabular-nums">
          {getAppVersion()}
        </span>
      </header>

      <div className="relative border-l border-border/80 pl-6 ml-2.5 space-y-9">
        {CHANGELOG_RELEASES.map((release) => (
          <article key={release.version} className="relative">
            <div
              className={`absolute -left-[31px] top-1 w-3.5 h-3.5 rounded-full border bg-background flex items-center justify-center ${
                release.isLatest ? "border-primary" : "border-border"
              }`}
              aria-hidden="true"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${release.isLatest ? "bg-primary" : "bg-muted-foreground/45"}`}
              />
            </div>

            <div className="flex items-center flex-wrap gap-2">
              <h2 className="text-sm font-semibold text-foreground tracking-tight">{release.version}</h2>
              {release.isLatest && (
                <span className="bg-primary/10 text-primary border border-primary/20 text-[10px] px-1.5 py-0.5 rounded-md font-semibold uppercase tracking-wider">
                  Latest
                </span>
              )}
              <span className="text-xs text-muted-foreground tabular-nums sm:ml-auto">{release.date}</span>
            </div>

            {release.summary && (
              <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed max-w-prose">{release.summary}</p>
            )}

            <ul className="mt-3.5 space-y-2.5 text-xs text-muted-foreground leading-relaxed max-w-prose">
              {release.entries.map((entry) => (
                <li key={entry.title} className="flex items-start gap-2.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                      release.isLatest ? "bg-primary" : "bg-muted-foreground/45"
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="inline-flex items-center flex-wrap gap-1.5 mr-1.5 align-baseline">
                      <strong className="font-semibold text-foreground">{entry.title}</strong>
                      {entry.tag && (
                        <span
                          className={`text-[10px] font-medium px-1.5 py-0.5 rounded border leading-none ${TAG_STYLES[entry.tag]}`}
                        >
                          {entry.tag}
                        </span>
                      )}
                    </div>
                    <span>{entry.description}</span>
                  </div>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <footer className="flex items-center gap-1.5 text-xs text-muted-foreground border-t border-border/60 pt-5">
        <Heart className="w-3.5 h-3.5 text-destructive shrink-0" aria-hidden="true" />
        <span>Pedigree PRO {getAppVersion()} · Built for clinical genetics</span>
      </footer>
    </section>
  );
}
