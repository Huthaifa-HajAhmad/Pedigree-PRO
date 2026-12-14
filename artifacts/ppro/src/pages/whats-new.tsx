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
    version: "Version 1.5.1",
    date: "December 2026",
    isLatest: true,
    summary: "Universal macOS desktop packaging fix and full cross-platform 1.5 release parity.",
    entries: [
      {
        title: "Universal macOS Desktop Packaging (Apple Silicon & Intel)",
        tag: "Export & Sync",
        description:
          "Restored macOS darwin-arm64 and darwin-x64 native toolchain binaries for Vite, Rollup, Tailwind, and Lightning CSS so universal macOS desktop installers build and ship alongside Windows and Linux.",
      },
    ],
  },
  {
    version: "Version 1.5.0",
    date: "December 2026",
    summary:
      "Flat Chronicle workspace and modal redesign, on-canvas quick settings, rebuilt minimap, and remarriage layout stability.",
    entries: [
      {
        title: "Chronicle Dashboard & Viewport-Pinned Collapsible App Shell",
        tag: "Editor & UI",
        description:
          "Pinned the workspace to full viewport height with a collapsible sidebar rail persisted across sessions, an accessible mobile drawer with background isolation and focus restoration, a container-responsive telemetry strip, miniature pedigree glyphs, recent patients, quick-create and import dialogs, a day-grouped activity timeline, and an upward-anchored profile dock with sharing key copy and Light/Dark switching.",
      },
      {
        title: "App-Wide Flat Chronicle Modal Overhaul",
        tag: "Editor & UI",
        description:
          "Audited and redesigned every dialog—Share, Export, Pedigree Wizard, Template Library (with live SVG previews and twin-group/annotation preservation), Help Center (with an interactive Shortcut Tester), Import, Feature Tour, Inbreeding Guidance, Auto-Lock, and confirmation modals—fixing focus restoration, keyboard guards, and Share revocation and key validation flows.",
      },
      {
        title: "On-Canvas Quick Settings & Hover Hints",
        tag: "Editor & UI",
        description:
          "Double-clicking any node, genotype, label, age, relationship line, sibship bar, or generation rail now opens a screen-locked Quick Settings popover for instant styling controls, paired with prolonged-hover hint pills (auto-retiring after 3 uses) and a Properties panel grace window eliminating click races.",
      },
      {
        title: "Rebuilt Minimap & Active Tab Closing",
        tag: "Editor & UI",
        description:
          "Rebuilt the Minimap with uniform aspect scaling, a true clamped camera viewport, live zoom readout with one-click Fit, and remarriage-safe family lines. Fixed closing the active tab so navigation falls back cleanly to the next open tab with persisted closed-tab state and race-free hydration.",
      },
      {
        title: "Node Appearance Panel, Tab Bar, Context Menu & Add Siblings",
        tag: "Editor & UI",
        description:
          "Added a live miniature clinical SVG symbol preview, unified vivid and pastel palettes, direct-click 2×2 quadrant editing, dual-split color swapping, and human-readable node names. Replaced skeuomorphic tabs with a compact tab dock, compacted the viewport-clamped context menu with inline swatches, streamlined Add Siblings with a birth-order strip, and fixed Ctrl/Cmd/Shift multi-select.",
      },
      {
        title: "Cascading Descendant Drag & Remarriage Layout Stability",
        tag: "Editor & UI",
        description:
          "Dragging couples now cascades visual offsets smoothly to all descendants while keeping generation rails synchronized, aligns newly created parents to their generation row, prevents married-in founder couple collapse, and preserves left-to-right remarriage alignment when adding children.",
      },
      {
        title: "Crash-Safe Key Rotation, Vault Key Protection & Share Payload Limits",
        tag: "Security",
        description:
          "Journaled desktop encryption key rotation with atomic writes and automatic startup recovery, prevented both desktop and browser builds from silently generating a new key over an existing encrypted database, and capped inflated share-link payloads at 10 MB.",
      },
    ],
  },
  {
    version: "Version 1.4.2",
    date: "December 2026",
    summary: "7-layer clinical genetics, cryptographic provenance, dual-backend parity, and reliability hardening.",
    entries: [
      {
        title: "Topological Kinship DP & Mendelian Risk Hardening",
        tag: "Clinical",
        description: (
          <>
            Replaced shallow inbreeding heuristics with cycle-safe topological kinship dynamic programming and wired
            Wright&apos;s inbreeding equilibrium (<code className={CODE_CLS}>q²(1−F) + qF</code>) directly into
            Mendelian risk calculations.
          </>
        ),
      },
      {
        title: "Cycle-Safe Incest Validation & Import Drop Summaries",
        tag: "Clinical",
        description:
          "Upgraded pedigree validation to arbitrary-depth ancestor BFS rejecting unsupported incestuous unions and surfaced clear dropped-record exclusion summaries in the import preview before saving.",
      },
      {
        title: "Strict 3-Way IPC Parity & Cross-Runtime Provenance",
        tag: "Security",
        description: (
          <>
            Enforced exact 44-command parity across React, browser WASM, and Tauri Rust backends, preserved omitted
            fields on partial updates, and verified raw-payload <code className={CODE_CLS}>.ppro</code> Ed25519
            signatures prior to schema normalization across both runtimes.
          </>
        ),
      },
      {
        title: "Race-Safe Persistence, Vault Recovery & Sealed Share Secrets",
        tag: "Security",
        description:
          "Prevented write loss on racing saves or malformed imports, kept encrypted desktop databases recoverable across restore, rekey, and erase workflows, sealed persisted share secrets, and reported partial data erasure accurately.",
      },
      {
        title: "Zero-PHI Diagnostics & Crash Recovery",
        tag: "Security",
        description:
          "Split pedigree edges into a strict discriminated union with dev/test layout postcondition checks and added a bounded zero-PHI diagnostics ring buffer with one-click Copy Diagnostics recovery in error boundaries.",
      },
    ],
  },
  {
    version: "Version 1.4.1",
    date: "November 2026",
    summary: "Export fidelity fixes, database-synced canvas tabs, and self-contained native encryption builds.",
    entries: [
      {
        title: "Export Fidelity (PPTX, Linkage PED & Free Annotations)",
        tag: "Export & Sync",
        description:
          "Restored dropped node detail and geometry in PowerPoint exports, emitted valid unique individual identifiers in Linkage PED exports, preserved unanchored free-floating annotations in custom templates, and removed empty prefixes on free annotations.",
      },
      {
        title: "Database-Synced Canvas Tabs & Clinical Editor Fixes",
        tag: "Editor & UI",
        description:
          'Synchronized open canvas tabs with stored database pedigrees, restricted genotype italics strictly to written gene names, aligned accessible sex controls, prevented self-loops during bulk couple creation, and fixed the "No patient" sentinel handling.',
      },
      {
        title: "Self-Contained Encrypted SQLite Desktop Builds",
        tag: "Security",
        description:
          "Built static SQLite3 Multiple Ciphers directly across Windows, macOS, and Linux without external Perl or OpenSSL toolchains.",
      },
    ],
  },
  {
    version: "Version 1.4.0",
    date: "August 2026",
    entries: [
      {
        title: "Line Crossing Bridges (Line Hopping)",
        tag: "Editor & UI",
        description:
          "Added automatic intersection detection between vertical sibling drop lines and relationship lines, rendering clear visual arc jump bridges to prevent ambiguity.",
      },
      {
        title: "Clinical Symbols (SAB & Stillbirth)",
        tag: "Clinical",
        description:
          "Standardized Spontaneous Abortion (SAB) to a clinical triangle shape (Δ) and implemented sex-specific Stillbirth (SB) symbols with diagonal slashes and validation.",
      },
      {
        title: "Multi-Family Generation Rails",
        tag: "Editor & UI",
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
        tag: "Editor & UI",
        description:
          "Seamlessly copy pedigree branches, subtrees, or individuals from one tab or project and paste into another while preserving relationships and clinical data.",
      },
      {
        title: "Subtree Alignment & Spacing",
        tag: "Editor & UI",
        description:
          "Added family-aware alignment guides and one-click equal horizontal distribution tools for sibling groups and founders.",
      },
      {
        title: "Zero-Knowledge Sharing, Vault Quarantine & Apache 2.0",
        tag: "Security",
        description:
          "Transitioned to Apache 2.0 open-source governance with ephemeral AES-256-GCM relay link sharing, fail-closed encrypted drafts and backups, desktop quarantine-on-key-mismatch protection, and dual-mode Ed25519 provenance verification.",
      },
    ],
  },
  {
    version: "Version 1.3.5",
    date: "July 2026",
    entries: [
      {
        title: "Layout Spacing Controls",
        tag: "Editor & UI",
        description:
          'Added dynamic "Between Gen Gap" and "Sibship Drop Height" sliders to customize pedigree layouts with immediate live redraws on the canvas.',
      },
      {
        title: "Topological Layout Engine",
        tag: "Editor & UI",
        description:
          "Upgraded the auto-layout engine to utilize topological Kahn sort longest-path layering, subtree-aware sibling spacing, and dynamic layout caching to prevent overlaps.",
      },
      {
        title: "Visual Quadrant Shading Editor",
        tag: "Editor & UI",
        description:
          'Redesigned custom quadrant shading with a visual 2×2 grid segment selector, restricting segment customization strictly to the "Quadrant" shading style.',
      },
      {
        title: "Age in Months & Suffix Support",
        tag: "Clinical",
        description: (
          <>
            Enabled typing custom age suffixes like months (<code className={CODE_CLS}>4m</code>). The DOB calculator
            automatically outputs age in months (e.g., <code className={CODE_CLS}>3m</code>) for infants under 1 year.
          </>
        ),
      },
      {
        title: "Inbreeding Clinical Guidance",
        tag: "Clinical",
        description:
          "Added a clinical information and evidence validation modal next to the Inbreeding Coefficients card, citing Wright (1922) and Bennett et al. (2021).",
      },
      {
        title: "UI & Accessibility Refinements",
        tag: "Editor & UI",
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
        tag: "Clinical",
        description: (
          <>
            Added dynamic inbreeding coefficient (<em>F</em>) calculation for the entire family tree, displaying
            Wright&apos;s path coefficients for consanguineous couples in the Risk sidebar.
          </>
        ),
      },
      {
        title: "Linkage / GATK PED File Support",
        tag: "Export & Sync",
        description: (
          <>
            Introduced bi-directional import and export support for standard pedigree{" "}
            <code className={CODE_CLS}>.ped</code> files.
          </>
        ),
      },
      {
        title: "Custom Pedigree Templates",
        tag: "Editor & UI",
        description:
          "Enabled saving any pedigree structure to local templates with custom names and descriptions in a confirmation-backed gallery view.",
      },
      {
        title: "Dual-Phenotype Shading, Multiple Genotypes & Publication Legend",
        tag: "Clinical",
        description:
          "Added multiple genotype rows per individual, quadrant split-shading with a secondary color picker, and a publication-grade legend with custom shading previews.",
      },
      {
        title: "Keyboard Navigation, Light/Dark Accents & Privacy Audit",
        tag: "Editor & UI",
        description:
          "Added canvas arrow-key navigation and digit shortcuts, simplified themes into Light/Dark modes with accent swatches, removed patient MRN fields for data minimization, and added SQLite header validation.",
      },
      {
        title: "Tauri Desktop Pinch Zoom & Native Support",
        tag: "Editor & UI",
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
        tag: "Clinical",
        description:
          "Custom font sizes, symbol offsets, and colors for mutant (+), wild-type (-), and separator (/) symbols dynamically rendered under nodes.",
      },
      {
        title: "Segmented Panel Controls",
        tag: "Editor & UI",
        description:
          "Upgraded Gender, Affection Status, and Genotype inputs to interactive segmented buttons with clinical icons.",
      },
      {
        title: "Interactive Onboarding Tour",
        tag: "Editor & UI",
        description:
          "Feature walkthrough modal explaining shortcuts, validation alerts, risk calculations, and offline capabilities.",
      },
      {
        title: "Canvas Layout Integration",
        tag: "Editor & UI",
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
        tag: "Export & Sync",
        description:
          "Full macOS build support with platform-guarded WebView2 zoom resets and cross-platform home directory resolution.",
      },
      {
        title: "Pedigree Wizard & Onboarding",
        tag: "Editor & UI",
        description:
          "Guided step-by-step wizard for creating family pedigrees and a first-run setup flow for new clinician profiles.",
      },
      {
        title: "Profile Danger Zone & Sibling Spacing",
        tag: "Security",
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
        tag: "Editor & UI",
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
        tag: "Editor & UI",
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
