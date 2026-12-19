import {
  AlertCircle,
  BookOpen,
  Clock,
  FileDown,
  GitMerge,
  Grid3x3,
  Keyboard,
  Lightbulb,
  Search,
  Share2,
  Shield,
  Stethoscope,
  Wand2,
} from "lucide-react";
import type React from "react";

export type TabId = "features" | "shortcuts" | "tips" | "collaborate" | "manual";

export interface TabDefinition {
  id: TabId;
  label: string;
  description: string;
  icon: React.ElementType;
}

export const TABS: TabDefinition[] = [
  {
    id: "features",
    label: "Features",
    description: "Clinical tools and integrity checks built into the pedigree canvas.",
    icon: Grid3x3,
  },
  {
    id: "shortcuts",
    label: "Shortcuts",
    description: "Keyboard and pointer actions for fast pedigree construction.",
    icon: Keyboard,
  },
  {
    id: "tips",
    label: "Tips",
    description: "Practical conventions for clean clinical pedigrees.",
    icon: Lightbulb,
  },
  {
    id: "collaborate",
    label: "Collaborate",
    description: "Zero-knowledge sharing, version history, and export formats.",
    icon: Share2,
  },
  {
    id: "manual",
    label: "User Manual",
    description: "Standard pedigree symbols, line conventions, and drawing steps.",
    icon: BookOpen,
  },
];

export interface FeatureHighlight {
  icon: React.ElementType;
  title: string;
  desc: string;
  shortcut: string | null;
}

export const FEATURE_HIGHLIGHTS: FeatureHighlight[] = [
  {
    icon: Wand2,
    title: "Auto-layout",
    desc: "Align generations and resolve node or edge collisions automatically.",
    shortcut: "L",
  },
  {
    icon: Stethoscope,
    title: "Risk Calculator",
    desc: "Compute Mendelian recurrence risks from pedigree structure and carrier states.",
    shortcut: null,
  },
  {
    icon: AlertCircle,
    title: "Validation",
    desc: "Detect disconnected nodes, impossible parent-child ages, and unsupported unions.",
    shortcut: null,
  },
  {
    icon: Shield,
    title: "Encrypted Sharing",
    desc: "Share via AES-256-GCM zero-knowledge links or seal directly for a recipient's Ed25519 key.",
    shortcut: null,
  },
  {
    icon: Clock,
    title: "Version Timeline",
    desc: "Browse, diff, preview, and restore signed snapshots of your pedigree.",
    shortcut: null,
  },
];

export interface ShortcutRow {
  key: string;
  desc: string;
  aliases?: string[];
}

export interface ShortcutSection {
  section: string;
  icon: React.ElementType;
  rows: ShortcutRow[];
}

export const SHORTCUTS: ShortcutSection[] = [
  {
    section: "Nodes",
    icon: Grid3x3,
    rows: [
      { key: "M", desc: "Male (add or convert)" },
      { key: "F", desc: "Female (add or convert)" },
      { key: "U", desc: "Unknown sex (add or convert)" },
      { key: "P", desc: "Pregnancy" },
      { key: "S", desc: "Spontaneous Abortion (SAB)" },
    ],
  },
  {
    section: "Relationships",
    icon: GitMerge,
    rows: [
      { key: "C", desc: "Add child" },
      { key: "R", desc: "Add partner" },
      { key: "B", desc: "Add sibling" },
      { key: "K", desc: "Link couple" },
      { key: "G", desc: "Link consanguinity" },
    ],
  },
  {
    section: "Edit",
    icon: Wand2,
    rows: [
      { key: "Del", desc: "Delete selected", aliases: ["Backspace"] },
      { key: "Ctrl+Z", desc: "Undo", aliases: ["Cmd+Z"] },
      { key: "Ctrl+Shift+Z", desc: "Redo", aliases: ["Cmd+Shift+Z", "Ctrl+Y", "Cmd+Y"] },
      { key: "Ctrl+C", desc: "Copy selected", aliases: ["Cmd+C"] },
      { key: "Ctrl+V", desc: "Paste", aliases: ["Cmd+V"] },
    ],
  },
  {
    section: "Canvas",
    icon: Keyboard,
    rows: [
      { key: "L", desc: "Auto-layout" },
      { key: "Ctrl+F", desc: "Search nodes", aliases: ["Cmd+F"] },
      { key: "Space+Drag", desc: "Pan canvas", aliases: ["Space"] },
      { key: "Ctrl+0", desc: "Fit to screen", aliases: ["Cmd+0"] },
    ],
  },
  {
    section: "Selection",
    icon: Search,
    rows: [
      { key: "Click", desc: "Select node" },
      { key: "Ctrl+Click", desc: "Multi-select" },
      { key: "Drag empty", desc: "Lasso select" },
      { key: "Arrow keys", desc: "Navigate nodes", aliases: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"] },
    ],
  },
];

export interface TipItem {
  number: number;
  title: string;
  body: string;
}

const RAW_TIPS: Omit<TipItem, "number">[] = [
  {
    title: "Set a proband",
    body: "Mark an individual as proband (arrow indicator) to anchor risk calculations and generation labeling.",
  },
  {
    title: "Snap & auto-layout",
    body: "Enable Snap mode to keep generations aligned. Press L to tidy complex pedigrees instantly.",
  },
  {
    title: "Share securely",
    body: "Paste a colleague's Ed25519 public key to seal the link for their profile only, or leave blank for an AES-256-GCM link with the key in the URL fragment.",
  },
  {
    title: "Annotations",
    body: "Double-click any annotation to edit text, or drag to reposition near canonical spots around nodes.",
  },
  {
    title: "Add siblings quickly",
    body: "Select a node and use the '+' sibling handle or press B to add siblings ordered by date of birth.",
  },
  {
    title: "Relationship lines",
    body: "Click the horizontal line connecting a couple to toggle consanguineous (double line), divorced, or separated states.",
  },
  {
    title: "Twin group alignment",
    body: "Select sibling nodes, open the context menu, and choose 'Mark as Twins' for monozygotic or dizygotic branching.",
  },
];

export const TIPS: TipItem[] = RAW_TIPS.map((tip, index) => ({
  ...tip,
  number: index + 1,
}));

export interface CollaborateSection {
  icon: React.ElementType;
  title: string;
  items: string[];
}

export const COLLABORATE_SECTIONS: CollaborateSection[] = [
  {
    icon: Share2,
    title: "Zero-Knowledge Share Links",
    items: [
      "Client-side AES-256-GCM encryption keeps the decryption key in the URL fragment, never sent to the relay.",
      "Optionally paste a recipient's Ed25519 public key to seal the payload so only their profile private key can decrypt it.",
      "Relay payloads expire automatically after 7 days and can be revoked immediately.",
      "When offline, Pedigree PRO falls back to self-contained compressed encrypted URLs.",
    ],
  },
  {
    icon: Clock,
    title: "Version Timeline",
    items: [
      "Browse and preview saved pedigree snapshots without overwriting your active canvas.",
      "Double-click any snapshot to restore it.",
      "Records the Ed25519 cryptographic identity and signature of each saver.",
    ],
  },
  {
    icon: GitMerge,
    title: "Import & Merge",
    items: [
      "Review incoming shared pedigrees or .ppro archives before applying changes.",
      "Merge — combine incoming updates into your active workspace.",
      "Branch — open as a separate, independent pedigree.",
      "Visual diff highlights added, removed, and modified individuals.",
    ],
  },
  {
    icon: FileDown,
    title: "Export Formats",
    items: [
      "PRO (.ppro) — signed archive containing nodes, edges, history, and notes. Add a password to encrypt it.",
      "Clinical Report — 2-page PDF with chart, summary counts, and validation notes.",
      "Diagrams — Landscape PDF, PNG/SVG (with optional transparent background), and editable PowerPoint (.pptx).",
      "Interchange — Standard JSON and Linkage PED (.ped).",
    ],
  },
];

export interface ManualSection {
  title: string;
  items: { term: string; desc: string }[];
}

export const MANUAL_SECTIONS: ManualSection[] = [
  {
    title: "1. Standard clinical symbols",
    items: [
      { term: "Male symbol", desc: "Represented by a square (□)." },
      { term: "Female symbol", desc: "Represented by a circle (○)." },
      { term: "Unknown sex", desc: "Represented by a diamond (◇)." },
      { term: "Affected individual", desc: "Indicated by a solid shaded symbol." },
      { term: "Deceased individual", desc: "Indicated by a diagonal slash (/) through the symbol." },
      { term: "Asymptomatic carrier", desc: "Indicated by a centered dot inside the symbol." },
      {
        term: "Spontaneous abortion (SAB)",
        desc: "Represented by a small triangle (△). Mark via the context menu or press S.",
      },
      {
        term: "Stillbirth (SB)",
        desc: "Represented by a smaller sex-specific symbol with a diagonal slash and 'SB' label.",
      },
      {
        term: "Adopted status",
        desc: "Represented by square brackets [ ] enclosing the symbol.",
      },
    ],
  },
  {
    title: "2. Pedigree line conventions",
    items: [
      {
        term: "Relationship line",
        desc: "A horizontal line connecting two individuals indicates a partnership or marriage.",
      },
      {
        term: "Consanguinity line",
        desc: "A double horizontal line indicates a blood relationship between partners.",
      },
      {
        term: "Sibship line",
        desc: "A horizontal line connecting siblings, ordered left-to-right from oldest to youngest.",
      },
      {
        term: "Twin branching",
        desc: "Diagonal lines from a shared point on the sibship line; monozygotic twins include a connecting horizontal bar.",
      },
    ],
  },
  {
    title: "3. Drawing workflow",
    items: [
      {
        term: "Step 1: Set the proband",
        desc: "Select the index patient and enable 'Proband' in the properties panel to display the proband arrow.",
      },
      {
        term: "Step 2: Add parents & partner",
        desc: "Use the handles around a selected node (top for parents, side for partner) or press R for a partner.",
      },
      {
        term: "Step 3: Add siblings & children",
        desc: "Use the '+' handle on a couple line to add children (or press C), and press B to add siblings.",
      },
      {
        term: "Step 4: Auto-layout",
        desc: "Press L at any time to align generations and resolve node or edge overlaps automatically.",
      },
    ],
  },
];

export function findMatchingShortcut(shortcutStr: string): ShortcutRow | null {
  const normalized = shortcutStr.replace(/\bCmd\+/g, "Ctrl+").toLowerCase();
  for (const section of SHORTCUTS) {
    for (const row of section.rows) {
      if (row.key.toLowerCase() === normalized) {
        return row;
      }
      if (row.aliases?.some((alias) => alias.toLowerCase() === normalized)) {
        return row;
      }
    }
  }
  return null;
}

export interface FilteredHelpContent {
  features: FeatureHighlight[];
  shortcuts: ShortcutSection[];
  tips: TipItem[];
  collaborate: CollaborateSection[];
  manual: ManualSection[];
  tabsWithMatches: TabId[];
}

export function filterHelpContent(rawQuery: string): FilteredHelpContent {
  const q = rawQuery.trim().toLowerCase();

  const features = q
    ? FEATURE_HIGHLIGHTS.filter(
        (f) =>
          f.title.toLowerCase().includes(q) ||
          f.desc.toLowerCase().includes(q) ||
          (f.shortcut !== null && f.shortcut.toLowerCase().includes(q)),
      )
    : FEATURE_HIGHLIGHTS;

  const shortcuts = q
    ? SHORTCUTS.map((sec) => ({
        ...sec,
        rows: sec.rows.filter((r) => r.desc.toLowerCase().includes(q) || r.key.toLowerCase().includes(q)),
      })).filter((sec) => sec.rows.length > 0)
    : SHORTCUTS;

  const tips = q ? TIPS.filter((t) => t.title.toLowerCase().includes(q) || t.body.toLowerCase().includes(q)) : TIPS;

  const collaborate = q
    ? COLLABORATE_SECTIONS.filter(
        (sec) => sec.title.toLowerCase().includes(q) || sec.items.some((item) => item.toLowerCase().includes(q)),
      )
    : COLLABORATE_SECTIONS;

  const manual = q
    ? MANUAL_SECTIONS.map((sec) => ({
        ...sec,
        items: sec.items.filter((item) => item.term.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q)),
      })).filter((sec) => sec.items.length > 0)
    : MANUAL_SECTIONS;

  const tabsWithMatches: TabId[] = [];
  if (features.length > 0) tabsWithMatches.push("features");
  if (shortcuts.length > 0) tabsWithMatches.push("shortcuts");
  if (tips.length > 0) tabsWithMatches.push("tips");
  if (collaborate.length > 0) tabsWithMatches.push("collaborate");
  if (manual.length > 0) tabsWithMatches.push("manual");

  return { features, shortcuts, tips, collaborate, manual, tabsWithMatches };
}
