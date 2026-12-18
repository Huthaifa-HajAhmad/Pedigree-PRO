import type { ActivityItem, LocalProfile, Patient, PedigreeSummary } from "@workspace/api-client-react";

export type ActivityEntityKind = "pedigree" | "patient" | "profile" | "system";
export type ActivityTone = "created" | "updated" | "deleted" | "profile";

export interface ResolvedActivityTarget {
  kind: ActivityEntityKind;
  title: string;
  href: string | null;
  pedigreeId?: number;
  isDeletedTarget: boolean;
}

export interface CollapsedActivityItem {
  id: number;
  action: string;
  actionLabel: string;
  tone: ActivityTone;
  subject: string;
  target: ResolvedActivityTarget;
  timestamp: string;
  count: number;
}

const SQLITE_UTC_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/;

/**
 * Parses timestamps produced by SQLite `datetime('now')` (UTC without timezone suffix)
 * as well as standard ISO-8601 strings.
 */
export function parseBackendDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  const normalized = SQLITE_UTC_RE.test(trimmed) ? `${trimmed.replace(" ", "T")}Z` : trimmed;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatRelativeTime(dateStr: string, nowMs: number = Date.now()): string {
  const date = parseBackendDate(dateStr);
  if (!date) return "—";

  const diffMs = nowMs - date.getTime();
  if (diffMs < 0) {
    // Minor clock skew
    return diffMs > -60_000 ? "Just now" : formatShortDate(date, nowMs);
  }

  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 45) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const nowDate = new Date(nowMs);
  const startOfToday = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime();
  const startOfItemDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const calDays = Math.round((startOfToday - startOfItemDay) / 86_400_000);
  if (calDays <= 1) return "Yesterday";
  if (calDays < 7) return `${calDays}d ago`;

  return formatShortDate(date, nowMs);
}

function formatShortDate(date: Date, nowMs: number): string {
  const nowYear = new Date(nowMs).getFullYear();
  const sameYear = date.getFullYear() === nowYear;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

export function formatExactTimestamp(dateStr: string): string {
  const date = parseBackendDate(dateStr);
  if (!date) return "—";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatPatientName(patient: Pick<Patient, "first_name" | "last_name">): string {
  const full = `${patient.first_name ?? ""} ${patient.last_name ?? ""}`.trim();
  return full || "Unnamed Patient";
}

/** Newest edit first, keeping pedigrees whose title or linked patient's name contains the query. */
export function findRecentPedigrees(
  pedigrees: PedigreeSummary[],
  query: string,
  patientsById: Map<number, Patient>,
): PedigreeSummary[] {
  const needle = query.trim().toLowerCase();
  const matches = (p: PedigreeSummary) => {
    const patient = p.patient_id === null ? undefined : patientsById.get(p.patient_id);
    const searchable = patient ? `${p.title}\n${formatPatientName(patient)}` : p.title;
    return searchable.toLowerCase().includes(needle);
  };
  return pedigrees.filter(matches).sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
}

export function getActivityActionMeta(action: string): { label: string; tone: ActivityTone } {
  switch (action) {
    case "created":
      return { label: "Created", tone: "created" };
    case "updated":
      return { label: "Edited", tone: "updated" };
    case "deleted":
      return { label: "Deleted", tone: "deleted" };
    case "profile_created":
      return { label: "Profile created", tone: "profile" };
    case "profile_switched":
      return { label: "Switched profile", tone: "profile" };
    case "profile_updated":
      return { label: "Profile updated", tone: "profile" };
    case "profile_deleted":
      return { label: "Profile removed", tone: "deleted" };
    case "imported":
      return { label: "Imported", tone: "created" };
    case "exported":
      return { label: "Exported", tone: "updated" };
    default: {
      const cleaned = action.replace(/_/g, " ").trim();
      const label = cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : "Activity";
      return { label, tone: "updated" };
    }
  }
}

export interface ActivityLookupMaps {
  pedigreesById: Map<number, PedigreeSummary>;
  patientsById: Map<number, Patient>;
  profilesById: Map<string, LocalProfile>;
}

export function buildActivityLookupMaps(
  pedigrees?: PedigreeSummary[],
  patients?: Patient[],
  profiles?: LocalProfile[],
): ActivityLookupMaps {
  const pedigreesById = new Map<number, PedigreeSummary>();
  for (const p of pedigrees ?? []) pedigreesById.set(p.id, p);

  const patientsById = new Map<number, Patient>();
  for (const pt of patients ?? []) patientsById.set(pt.id, pt);

  const profilesById = new Map<string, LocalProfile>();
  for (const pr of profiles ?? []) profilesById.set(pr.id, pr);

  return { pedigreesById, patientsById, profilesById };
}

const PEDIGREE_SUBJ_RE = /^pedigree_(\d+)$/i;
const PATIENT_SUBJ_RE = /^patient_(\d+)$/i;
const PROFILE_SUBJ_RE = /^profile_(.+)$/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function resolveActivitySubject(
  subject: string,
  action: string,
  lookups: ActivityLookupMaps,
): ResolvedActivityTarget {
  const pedMatch = PEDIGREE_SUBJ_RE.exec(subject);
  if (pedMatch) {
    const id = Number.parseInt(pedMatch[1]!, 10);
    const ped = lookups.pedigreesById.get(id);
    if (ped) {
      return {
        kind: "pedigree",
        title: ped.title || "Untitled Pedigree",
        href: `/pedigrees/${ped.id}`,
        pedigreeId: ped.id,
        isDeletedTarget: false,
      };
    }
    return {
      kind: "pedigree",
      title: action === "deleted" ? "Deleted Pedigree" : "Archived Pedigree",
      href: null,
      isDeletedTarget: true,
    };
  }

  const patMatch = PATIENT_SUBJ_RE.exec(subject);
  if (patMatch) {
    const id = Number.parseInt(patMatch[1]!, 10);
    const pt = lookups.patientsById.get(id);
    if (pt) {
      return {
        kind: "patient",
        title: formatPatientName(pt),
        href: `/patients/${pt.id}`,
        isDeletedTarget: false,
      };
    }
    return {
      kind: "patient",
      title: action === "deleted" ? "Removed Patient" : "Archived Patient",
      href: null,
      isDeletedTarget: true,
    };
  }

  const profMatch = PROFILE_SUBJ_RE.exec(subject);
  const candidateProfileId = profMatch ? profMatch[1]! : subject;
  if (profMatch || action.startsWith("profile_") || UUID_RE.test(subject)) {
    const profile = lookups.profilesById.get(candidateProfileId);
    if (profile) {
      return {
        kind: "profile",
        title: profile.display_name,
        href: "/profiles",
        isDeletedTarget: false,
      };
    }
    return {
      kind: "profile",
      title: "Clinician Profile",
      href: "/profiles",
      isDeletedTarget: action === "profile_deleted",
    };
  }

  return {
    kind: "system",
    title: subject || "Workspace Event",
    href: null,
    isDeletedTarget: false,
  };
}

/**
 * Collapses consecutive identical `(subject, action)` entries (such as rapid canvas
 * auto-save bursts) into a single human-readable timeline row with an occurrence count.
 */
export function collapseConsecutiveActivity(
  items: ActivityItem[] | undefined,
  lookups: ActivityLookupMaps,
): CollapsedActivityItem[] {
  if (!items || items.length === 0) return [];

  const result: CollapsedActivityItem[] = [];
  for (const item of items) {
    const prev = result[result.length - 1];
    if (prev && prev.subject === item.subject && prev.action === item.action) {
      prev.count += 1;
      continue;
    }

    const { label, tone } = getActivityActionMeta(item.action);
    const target = resolveActivitySubject(item.subject, item.action, lookups);

    result.push({
      id: item.id,
      action: item.action,
      actionLabel: label,
      tone,
      subject: item.subject,
      target,
      timestamp: item.timestamp,
      count: 1,
    });
  }

  return result;
}

const TITLE_PREFIX_RE = /^(dr\.?|prof\.?|mr\.?|ms\.?|mrs\.?)$/i;

export function getProfileInitials(displayName: string | null | undefined): string {
  if (!displayName) return "U";
  const parts = displayName
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0 && !TITLE_PREFIX_RE.test(part));

  if (parts.length === 0) {
    const fallback = displayName.trim().slice(0, 2).toUpperCase();
    return fallback || "U";
  }
  if (parts.length === 1) {
    return parts[0]!.slice(0, 2).toUpperCase();
  }
  return `${parts[0]![0]!}${parts[parts.length - 1]![0]!}`.toUpperCase();
}

export function formatKeyFingerprint(publicKey: string | null | undefined): string {
  if (!publicKey) return "Local key";
  const clean = publicKey.trim();
  if (clean.length <= 14) return clean;
  return `${clean.slice(0, 6)}…${clean.slice(-4)}`;
}
