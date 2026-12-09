import {
  AlertCircle, BookOpen, Clock, FileDown, GitMerge, Grid3x3,
  Keyboard, Lightbulb, Share2, Shield, Stethoscope, Wand2,
} from "lucide-react";
import type { ElementType } from "react";

export type TabId = "features" | "shortcuts" | "tips" | "collaborate" | "manual";

export const TABS: { id: TabId; label: string; icon: ElementType }[] = [
  { id: "features", label: "Features", icon: Grid3x3 },
  { id: "shortcuts", label: "Shortcuts", icon: Keyboard },
  { id: "tips", label: "Tips", icon: Lightbulb },
  { id: "collaborate", label: "Collaborate", icon: Share2 },
  { id: "manual", label: "User Manual", icon: BookOpen },
];

export const TAB_BLURBS: Record<TabId, string> = {
  features: "Discover the powerful clinical tools built directly into the pedigree canvas.",
  shortcuts: "Optimize your workflow with keyboard hotkeys for rapid pedigree construction.",
  tips: "Useful best practices, styling tips, and Canvas operations.",
  collaborate: "Learn how serverless links, encrypted relays, imports, and formats work.",
  manual: "Nomenclature standards, pedigree conventions, and step-by-step drawing instructions.",
};

export const FEATURE_HIGHLIGHTS = [
  { icon: Wand2, title: "Auto-layout", desc: "Instantly tidy complex pedigrees with generation-aligned layout.", shortcut: "Ctrl+L" },
  { icon: Stethoscope, title: "Risk Calculator", desc: "Compute recurrence risks from pedigree structure and inheritance patterns.", shortcut: null },
  { icon: AlertCircle, title: "Validation", desc: "Detect pedigree errors: disconnected nodes, missing parents, age inconsistencies.", shortcut: null },
  { icon: Shield, title: "Encrypted Sharing", desc: "End-to-end encrypt share links with a recipient's Ed25519 public key.", shortcut: null },
  { icon: Clock, title: "Version Timeline", desc: "Browse, preview, and restore any past version of your pedigree.", shortcut: null },
];

export const SHORTCUTS = [
  { section: "Nodes", rows: [
    { key: "M", desc: "Male" },
    { key: "F", desc: "Female" },
    { key: "U", desc: "Unknown" },
    { key: "P", desc: "Pregnancy" },
    { key: "S", desc: "Spontaneous Abortion (SAB)" },
  ]},
  { section: "Edit", rows: [
    { key: "Del", desc: "Delete selected" },
    { key: "Ctrl+Z", desc: "Undo" },
    { key: "Ctrl+Y", desc: "Redo" },
    { key: "Ctrl+A", desc: "Select all" },
  ]},
  { section: "Canvas", rows: [
    { key: "Ctrl+L", desc: "Auto-layout" },
    { key: "/", desc: "Search nodes" },
    { key: "Space+Drag", desc: "Pan canvas" },
    { key: "Ctrl+Drag", desc: "Extend lines" },
  ]},
  { section: "Selection", rows: [
    { key: "Click", desc: "Select node" },
    { key: "Ctrl+Click", desc: "Multi-select" },
    { key: "Drag empty", desc: "Lasso select" },
  ]},
];

export const TIPS = [
  { title: "Set a proband", body: "Mark any node as proband (arrow indicator) to anchor risk calculations and auto-labeling." },
  { title: "Snap & auto-layout", body: "Enable Snap mode to keep generations aligned. Use Ctrl+L to tidy complex pedigrees instantly." },
  { title: "Share securely", body: "Paste a colleague's Ed25519 public key to encrypt the share link. No key = open link (not HIPAA-safe)." },
  { title: "Annotations", body: "Double-click any annotation to edit text. Drag to reposition. They snap to canonical spots near nodes." },
  { title: "Add Siblings Quickly", body: "Select a node and click the '+' sibling handle to add multiple siblings at once. They will be ordered by date of birth automatically." },
  { title: "Change Relationship Lines", body: "Click on the horizontal line connecting a couple to mark it as consanguineous (double line), divorced (slashed line), or dissolved." },
  { title: "Twin group alignment", body: "Select sibling nodes, open the context menu, and click 'Mark as Twins'. You can toggle between monozygotic (identical) and dizygotic (fraternal) layouts." },
  { title: "Encrypted Relay Sharing", body: "Use zero-knowledge encrypted relay links or compressed URLs to securely share pedigrees with colleagues without saving to the cloud." }
];

export const MANUAL_SECTIONS = [
  {
    title: "1. Standard Clinical Symbols",
    items: [
      { term: "Male Symbol", desc: "Represented by a Square (□)." },
      { term: "Female Symbol", desc: "Represented by a Circle (○)." },
      { term: "Unknown Gender", desc: "Represented by a Diamond (◇)." },
      { term: "Affected Individual", desc: "Indicated by a fully colored/shaded symbol (solid fill)." },
      { term: "Deceased Individual", desc: "Indicated by a diagonal line (/) running through the symbol." },
      { term: "Asymptomatic Carrier", desc: "Indicated by a small dot inside the symbol." },
      { term: "Spontaneous Abortion (SAB)", desc: "Represented by a small triangle (△). Can be marked via the context menu or pressing 'S'." },
      { term: "Stillbirth (SB)", desc: "Represented by a smaller sex-specific symbol with a diagonal slash and 'SB' label. Can be toggled in properties or context menu." },
      { term: "Adopted Status", desc: "Represented by brackets [ ] enclosing the symbol. Can be toggled in the node properties panel." },
    ]
  },
  {
    title: "2. Pedigree Line Conventions",
    items: [
      { term: "Relationship Line", desc: "A horizontal line connecting two individuals indicates a relationship or marriage." },
      { term: "Consanguinity Line", desc: "A double horizontal line indicates a blood relationship (consanguineous couple / cousin marriage)." },
      { term: "Sibship Line", desc: "A horizontal line connecting siblings, ordered by birth order from oldest (left) to youngest (right)." },
      { term: "Twin Branching", desc: "A diagonal branch originating from the sibship line. Monozygotic (identical) twins have a horizontal bar connecting their diagonal branches; dizygotic (fraternal) twins do not." },
    ]
  },
  {
    title: "3. Step-by-Step Drawing Guide",
    items: [
      { term: "Step 1: Start with the Proband", desc: "Designate the index patient by selecting a node and checking 'Mark as Proband' in the sidebar to add the arrow indicator." },
      { term: "Step 2: Add Parents & Partner", desc: "Select a node and click the handles that appear around it (top for parents, sides for partners) to grow the pedigree." },
      { term: "Step 3: Add Siblings & Offspring", desc: "Use the '+' handle on the parent relationship line to add children, or select a node and click the sibling handle to add siblings." },
      { term: "Step 4: Resolve Collisions", desc: "Press 'Ctrl+L' at any time to run the auto-layout engine, aligning generations and fixing line overlaps automatically." },
    ]
  }
];

export const COLLABORATE_SECTIONS = [
  {
    icon: Share2,
    title: "Share Link",
    items: [
      "Generate a secure link via the unified Collaborate modal.",
      "Select view-only or full editor access permissions.",
      "Paste a recipient's Ed25519 public key to encrypt the database blob.",
      "Relay links expire automatically after 7 days.",
    ],
  },
  {
    icon: GitMerge,
    title: "Self-Contained Encrypted URLs",
    items: [
      "Compressed base64url links containing the complete encrypted dataset.",
      "Requires zero server infrastructure or external relay connectivity.",
      "Protected by ephemeral Ed25519 + AES-256-GCM sealed envelopes.",
      "Recipient decrypts directly within their local browser or desktop app.",
    ],
  },
  {
    icon: Clock,
    title: "Version Timeline",
    items: [
      "Browse and manage previous pedigree versions.",
      "Click to preview, double-click to restore.",
      "Auto-play cycles through versions to inspect history.",
      "Shows cryptographic identity (Ed25519 key) of each saver.",
    ],
  },
  {
    icon: GitMerge,
    title: "Import & Merge",
    items: [
      "When loading shared pedigrees, review changes before merging.",
      "Merge — combine incoming updates into your current canvas.",
      "Branch — save as a separate, independent workspace.",
      "Visual diff highlights added (green), removed (red), and modified (yellow) nodes.",
    ],
  },
  {
    icon: FileDown,
    title: "Export Formats",
    items: [
      "PRO (.ppro) — complete encrypted archive with version history.",
      "Clinical Report — PDF with risk assessment and validation.",
      "Diagrams — PNG/SVG with optional transparent backgrounds.",
      "PowerPoint — fully editable slide deck with native shapes.",
    ],
  },
];
