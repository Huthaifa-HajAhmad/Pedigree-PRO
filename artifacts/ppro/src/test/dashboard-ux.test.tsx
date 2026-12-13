import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ActivityItem, LocalProfile, Patient, PedigreeSummary } from "@workspace/api-client-react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { Layout } from "@/components/Layout";
import {
  buildActivityLookupMaps,
  collapseConsecutiveActivity,
  formatKeyFingerprint,
  formatRelativeTime,
  getProfileInitials,
  parseBackendDate,
  resolveActivitySubject,
} from "@/lib/dashboard-utils";
import Dashboard from "@/pages/dashboard";
import WhatsNewPage from "@/pages/whats-new";

const samplePedigrees: PedigreeSummary[] = [
  {
    id: 2,
    title: "BRCA1 Cascade Evaluation",
    patient_id: 1,
    node_count: 14,
    version_count: 3,
    creator_key: "pk_abc",
    created_at: "2026-12-13 09:00:00",
    updated_at: "2026-12-13 10:15:00",
  },
];

const samplePatients: Patient[] = [
  {
    id: 1,
    first_name: "Elena",
    last_name: "Vance",
    date_of_birth: "1986-04-12",
    sex: "female",
    ethnicity: null,
    referral_reason: "Hereditary breast cancer panel",
    clinician_key: "pk_abc",
    created_at: "2026-12-12 08:00:00",
    updated_at: "2026-12-12 08:00:00",
  },
];

const sampleProfiles: LocalProfile[] = [
  {
    id: "7a1d4f28-8e23-4b91-a2c1-5e9a3d10f4c2",
    display_name: "Dr. Sarah Chen",
    role_label: "Clinical Geneticist",
    public_key: "ed25519_a1b2c3d4e5f6g7h8i9j0",
    created_at: "2026-12-01 08:00:00",
    last_used_at: "2026-12-13 10:00:00",
  },
];

const sampleActivity: ActivityItem[] = [
  { id: 10, action: "updated", subject: "pedigree_2", actor_key: null, timestamp: "2026-12-13 10:20:00" },
  { id: 9, action: "updated", subject: "pedigree_2", actor_key: null, timestamp: "2026-12-13 10:19:00" },
  { id: 8, action: "updated", subject: "pedigree_2", actor_key: null, timestamp: "2026-12-13 10:18:00" },
  { id: 7, action: "created", subject: "pedigree_2", actor_key: null, timestamp: "2026-12-13 10:10:00" },
];

vi.mock("@/lib/version", () => ({
  getAppVersion: () => "v1.4.0",
}));

vi.mock("@workspace/api-client-react", () => ({
  queryKeys: {
    pedigrees: ["pedigrees"],
    patients: ["patients"],
    profiles: ["profiles"],
    dashboardStats: ["dashboard", "stats"],
    recentActivity: ["activity"],
  },
  useGetDashboardStats: () => ({
    data: {
      total_patients: 1,
      total_pedigrees: 1,
      total_profiles: 1,
      pedigrees_this_week: 1,
      pedigrees_this_month: 1,
    },
    isLoading: false,
  }),
  useGetRecentActivity: () => ({ data: sampleActivity, isLoading: false }),
  useListPedigrees: () => ({ data: samplePedigrees, isLoading: false }),
  useListPatients: () => ({ data: samplePatients, isLoading: false }),
  useListProfiles: () => ({ data: sampleProfiles, isLoading: false }),
  useSwitchProfile: () => ({ mutate: vi.fn(), isPending: false }),
  useClearActivity: () => ({ mutate: vi.fn(), isPending: false }),
  useCreatePedigree: () => ({ mutate: vi.fn(), isPending: false }),
  getProfilePrivateKey: vi.fn().mockResolvedValue(null),
  validatePproExport: vi.fn(),
}));

describe("dashboard-utils", () => {
  const lookups = buildActivityLookupMaps(samplePedigrees, samplePatients, sampleProfiles);

  it("resolves raw pedigree, patient, and profile subjects into human-readable titles and links", () => {
    expect(resolveActivitySubject("pedigree_2", "updated", lookups)).toEqual({
      kind: "pedigree",
      title: "BRCA1 Cascade Evaluation",
      href: "/pedigrees/2",
      pedigreeId: 2,
      isDeletedTarget: false,
    });

    expect(resolveActivitySubject("pedigree_999", "deleted", lookups)).toEqual({
      kind: "pedigree",
      title: "Deleted Pedigree",
      href: null,
      isDeletedTarget: true,
    });

    expect(resolveActivitySubject("patient_1", "created", lookups)).toEqual({
      kind: "patient",
      title: "Elena Vance",
      href: "/patients/1",
      isDeletedTarget: false,
    });

    expect(resolveActivitySubject("profile_7a1d4f28-8e23-4b91-a2c1-5e9a3d10f4c2", "profile_created", lookups)).toEqual({
      kind: "profile",
      title: "Dr. Sarah Chen",
      href: "/profiles",
      isDeletedTarget: false,
    });

    expect(resolveActivitySubject("7a1d4f28-8e23-4b91-a2c1-5e9a3d10f4c2", "profile_switched", lookups)).toEqual({
      kind: "profile",
      title: "Dr. Sarah Chen",
      href: "/profiles",
      isDeletedTarget: false,
    });
  });

  it("collapses consecutive auto-save bursts while keeping distinct actions separate", () => {
    const raw: ActivityItem[] = [
      ...sampleActivity,
      { id: 6, action: "updated", subject: "pedigree_1", actor_key: null, timestamp: "2026-12-13 09:55:00" },
      { id: 5, action: "updated", subject: "pedigree_1", actor_key: null, timestamp: "2026-12-13 09:50:00" },
    ];

    const collapsed = collapseConsecutiveActivity(raw, lookups);
    expect(collapsed).toHaveLength(3);

    expect(collapsed[0]).toMatchObject({
      id: 10,
      action: "updated",
      actionLabel: "Edited",
      count: 3,
      timestamp: "2026-12-13 10:20:00",
      target: { title: "BRCA1 Cascade Evaluation", href: "/pedigrees/2" },
    });

    expect(collapsed[1]).toMatchObject({
      id: 7,
      action: "created",
      actionLabel: "Created",
      count: 1,
      target: { title: "BRCA1 Cascade Evaluation", href: "/pedigrees/2" },
    });

    expect(collapsed[2]).toMatchObject({
      id: 6,
      action: "updated",
      count: 2,
      target: { title: "Archived Pedigree", href: null, isDeletedTarget: true },
    });
  });

  it("parses SQLite UTC timestamps accurately and formats relative times", () => {
    const parsed = parseBackendDate("2026-12-13 10:00:00");
    expect(parsed?.toISOString()).toBe("2026-12-13T10:00:00.000Z");

    const baseNow = Date.parse("2026-12-13T10:00:00.000Z");
    expect(formatRelativeTime("2026-12-13 09:59:40", baseNow)).toBe("Just now");
    expect(formatRelativeTime("2026-12-13 09:48:00", baseNow)).toBe("12m ago");
    expect(formatRelativeTime("2026-12-13 07:00:00", baseNow)).toBe("3h ago");
    expect(formatRelativeTime("2026-12-12 09:00:00", baseNow)).toBe("Yesterday");
    expect(formatRelativeTime("2026-12-09 09:00:00", baseNow)).toBe("4d ago");
  });

  it("extracts clinical initials ignoring honorifics and truncates key fingerprints", () => {
    expect(getProfileInitials("Dr. Sarah Chen")).toBe("SC");
    expect(getProfileInitials("Prof. Alan Grant")).toBe("AG");
    expect(getProfileInitials("Test")).toBe("TE");
    expect(getProfileInitials("")).toBe("U");

    expect(formatKeyFingerprint("ed25519_a1b2c3d4e5f6g7h8i9j0")).toBe("ed2551…i9j0");
    expect(formatKeyFingerprint("shortkey")).toBe("shortkey");
  });
});

describe("Dashboard, Profile Dock & What's New UI", () => {
  beforeAll(() => {
    if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
      Object.defineProperty(window, "matchMedia", {
        writable: true,
        value: vi.fn().mockImplementation((query: string) => ({
          matches: false,
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        })),
      });
    }
  });

  const renderWithQuery = (ui: React.ReactElement) => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
  };

  it("renders human-readable pedigree names and collapsed activity without raw internal IDs", () => {
    renderWithQuery(<Dashboard />);

    expect(screen.getByText("Welcome back, Dr. Sarah Chen")).toBeInTheDocument();
    expect(screen.getAllByText("BRCA1 Cascade Evaluation").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("Elena Vance").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("14 individuals")).toBeInTheDocument();
    expect(screen.getByText("3×")).toBeInTheDocument();
    expect(screen.queryByText("pedigree_2")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("quick-new-pedigree"));
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
  });

  it("opens an interactive Profile Dock popover menu from the sidebar footer", () => {
    renderWithQuery(
      <Layout>
        <div>Body</div>
      </Layout>,
    );

    const trigger = screen.getByTestId("active-profile-indicator");
    expect(trigger.tagName).toBe("BUTTON");
    fireEvent.click(trigger);

    expect(screen.getByTestId("profile-dock-menu")).toBeInTheDocument();
    expect(screen.getByTestId("profile-menu-copy-key")).toBeInTheDocument();
    expect(screen.getByTestId("profile-menu-theme-light")).toBeInTheDocument();
    expect(screen.getByTestId("profile-menu-theme-dark")).toBeInTheDocument();
    expect(screen.getByTestId("profile-menu-manage")).toBeInTheDocument();
  });

  it("renders refreshed What's New changelog without raw markdown or LaTeX syntax", () => {
    render(<WhatsNewPage />);

    expect(screen.getByText("Upcoming · Post-1.4.0 Updates")).toBeInTheDocument();
    expect(screen.getByText("Redesigned Clinical Dashboard & Profile Dock")).toBeInTheDocument();
    expect(screen.queryByText(/\$F\$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/`4m`/)).not.toBeInTheDocument();
  });
});
