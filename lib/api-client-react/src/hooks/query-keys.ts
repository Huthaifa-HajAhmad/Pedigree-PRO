/** Query keys shared by every React Query hook, so cache updates can target the right data. */

export const queryKeys = {
  profiles: ["profiles"] as const,
  patients: ["patients"] as const,
  patient: (id: number) => ["patients", id] as const,
  pedigrees: ["pedigrees"] as const,
  pedigree: (id: number) => ["pedigrees", id] as const,
  versions: (pedigreeId: number) => ["versions", pedigreeId] as const,
  versionDetail: (pedigreeId: number, versionId: number) => ["versions", pedigreeId, versionId] as const,
  dashboardStats: ["dashboard", "stats"] as const,
  recentActivity: ["activity"] as const,
  preferences: ["preferences"] as const,
};
