import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ActivityItem, LocalProfile, Patient, PedigreeSummary } from "@workspace/api-client-react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Layout } from "@/components/Layout";
import { TooltipProvider } from "@/components/ui/tooltip";
import { groupActivityByDay } from "@/lib/activity-grouping";
import {
  buildActivityLookupMaps,
  collapseConsecutiveActivity,
  formatKeyFingerprint,
  formatRelativeTime,
  getProfileInitials,
  parseBackendDate,
  resolveActivitySubject,
} from "@/lib/dashboard-utils";
import { safeGetItem, safeRemoveItem, safeSetItem } from "@/lib/safe-local-storage";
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
  getAppVersion: () => "v1.5.1",
}));

vi.mock("@workspace/api-client-react", () => ({
  queryKeys: {
    pedigrees: ["pedigrees"],
    patients: ["patients"],
    profiles: ["profiles"],
    dashboardStats: ["dashboard", "stats"],
    recentActivity: ["activity"],
  },
  useOpenShareLink: () => () => undefined,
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
  useGetPedigree: () => ({ data: undefined, isError: false }),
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

  it("groups collapsed activity into Today, Yesterday, and Earlier buckets omitting empty buckets", () => {
    const now = new Date(2026, 11, 14, 15, 0, 0).getTime();
    const todayTs = new Date(2026, 11, 14, 10, 30, 0).toISOString();
    const yesterdayTs = new Date(2026, 11, 13, 18, 0, 0).toISOString();
    const earlierTs = new Date(2026, 11, 10, 9, 0, 0).toISOString();

    const raw: ActivityItem[] = [
      { id: 30, action: "updated", subject: "pedigree_2", actor_key: null, timestamp: todayTs },
      { id: 20, action: "created", subject: "patient_1", actor_key: null, timestamp: yesterdayTs },
      { id: 10, action: "created", subject: "pedigree_2", actor_key: null, timestamp: earlierTs },
    ];

    const collapsed = collapseConsecutiveActivity(raw, lookups);
    const grouped = groupActivityByDay(collapsed, now);

    expect(grouped.map((g) => g.label)).toEqual(["Today", "Yesterday", "Earlier"]);
    expect(grouped[0]!.items.map((i) => i.id)).toEqual([30]);
    expect(grouped[1]!.items.map((i) => i.id)).toEqual([20]);
    expect(grouped[2]!.items.map((i) => i.id)).toEqual([10]);

    const onlyToday = groupActivityByDay([collapsed[0]!], now);
    expect(onlyToday.map((g) => g.label)).toEqual(["Today"]);

    // 47h ago across two local calendar days must format as "2d ago", not "Yesterday"
    const lateTonight = new Date(2026, 11, 14, 23, 0, 0).getTime();
    const twoDaysAgoLate = new Date(2026, 11, 12, 23, 30, 0).toISOString();
    expect(formatRelativeTime(twoDaysAgoLate, lateTonight)).toBe("2d ago");
  });
});

describe("Dashboard, Profile Dock & What's New UI", () => {
  const setViewportWidth = (width: number) => {
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: width,
    });
  };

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

  beforeEach(() => {
    safeRemoveItem("ppro_sidebar_collapsed");
    setViewportWidth(1280);
  });

  const renderWithQuery = (ui: React.ReactElement) => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={qc}>
        <TooltipProvider>{ui}</TooltipProvider>
      </QueryClientProvider>,
    );
  };

  it("renders human-readable pedigree names and collapsed activity without raw internal IDs", () => {
    renderWithQuery(<Dashboard />);

    expect(screen.getByText("Welcome back, Dr. Sarah Chen")).toBeInTheDocument();
    expect(screen.getAllByText("BRCA1 Cascade Evaluation").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("Elena Vance").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId("recent-pedigree-2")).toHaveTextContent("14 individuals");
    expect(screen.getByText("3×")).toBeInTheDocument();
    expect(screen.queryByText("pedigree_2")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("quick-new-pedigree"));
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
  });

  it("sums up the workspace in one line and groups activity by day", () => {
    renderWithQuery(<Dashboard />);

    const summary = screen.getByTestId("dashboard-summary");
    for (const part of ["1 pedigree", "+1 this week", "14 individuals", "1 patient", "3 versions"]) {
      expect(summary).toHaveTextContent(part);
    }

    expect(screen.getByTestId("activity-day-group")).toBeInTheDocument();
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

  it("renders collapsed rail from stored preference while preserving nav links, aria-current, and profile dock", () => {
    safeSetItem("ppro_sidebar_collapsed", "1");
    renderWithQuery(
      <Layout>
        <div>Body</div>
      </Layout>,
    );

    const toggle = screen.getByTestId("sidebar-toggle");
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    const expectedNavs = [
      ["nav-dashboard", "Dashboard"],
      ["nav-pedigrees", "Pedigrees"],
      ["nav-patients", "Patients"],
      ["nav-profiles", "Profiles"],
      ["nav-settings", "Settings"],
      ["nav-what's new", "What's New"],
      ["nav-about", "About"],
    ] as const;

    for (const [testId, label] of expectedNavs) {
      const link = screen.getByTestId(testId);
      expect(link.tagName).toBe("A");
      expect(link).toHaveAccessibleName(label);
    }

    expect(screen.getByTestId("nav-dashboard")).toHaveAttribute("aria-current", "page");

    fireEvent.click(screen.getByTestId("active-profile-indicator"));
    expect(screen.getByTestId("profile-dock-menu")).toBeInTheDocument();
    expect(screen.getByTestId("profile-menu-copy-key")).toBeInTheDocument();
    expect(screen.getByTestId("profile-menu-manage")).toBeInTheDocument();
  });

  it("opens search from the sidebar and with Ctrl+K", () => {
    renderWithQuery(
      <Layout>
        <div>Body</div>
      </Layout>,
    );

    fireEvent.click(screen.getByTestId("sidebar-search"));
    expect(screen.getByRole("combobox")).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });

  it("does not open search over another dialog, such as the privacy lock screen", () => {
    renderWithQuery(
      <Layout>
        <div role="alertdialog">Workstation locked</div>
      </Layout>,
    );
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("toggles sidebar collapse state, persists to safe-local-storage, and respects viewport defaults", () => {
    setViewportWidth(1280);
    const { unmount } = renderWithQuery(
      <Layout>
        <div>Body</div>
      </Layout>,
    );

    const toggle = screen.getByTestId("sidebar-toggle");
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(safeGetItem("ppro_sidebar_collapsed")).toBe("1");
    unmount();

    // Remount preserves stored collapsed state
    const second = renderWithQuery(
      <Layout>
        <div>Body</div>
      </Layout>,
    );
    expect(screen.getByTestId("sidebar-toggle")).toHaveAttribute("aria-expanded", "false");
    second.unmount();

    // No stored value: 900px auto-collapses
    safeRemoveItem("ppro_sidebar_collapsed");
    setViewportWidth(900);
    const third = renderWithQuery(
      <Layout>
        <div>Body</div>
      </Layout>,
    );
    expect(screen.getByTestId("sidebar-toggle")).toHaveAttribute("aria-expanded", "false");
    third.unmount();

    // Stored "0" overrides 900px default
    safeSetItem("ppro_sidebar_collapsed", "0");
    setViewportWidth(900);
    renderWithQuery(
      <Layout>
        <div>Body</div>
      </Layout>,
    );
    expect(screen.getByTestId("sidebar-toggle")).toHaveAttribute("aria-expanded", "true");
  });

  it("handles mobile drawer modal inert state and Escape dismissal without leaking to handled events", () => {
    setViewportWidth(500);
    renderWithQuery(
      <Layout>
        <div>Mobile Body</div>
      </Layout>,
    );

    const openBtn = screen.getByRole("button", { name: "Open navigation" });
    const main = screen.getByRole("main");
    expect(main).not.toHaveAttribute("inert");

    fireEvent.click(openBtn);
    expect(main).toHaveAttribute("inert");

    // Pre-handled Escape (e.g. from an inner Popover) must not close the drawer
    const preventedEscape = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
    preventedEscape.preventDefault();
    window.dispatchEvent(preventedEscape);
    expect(main).toHaveAttribute("inert");

    // Unhandled Escape closes the drawer
    fireEvent.keyDown(window, { key: "Escape" });
    expect(main).not.toHaveAttribute("inert");
  });

  it("lists the sharing update first, then 1.5.1 news, and marks only the first as latest", () => {
    render(<WhatsNewPage />);

    const [newest, previous] = screen.getAllByRole("article");
    expect(within(newest!).getByRole("heading", { name: "Sharing update" })).toBeInTheDocument();
    expect(within(newest!).getByText("Latest")).toBeInTheDocument();
    expect(within(previous!).getByRole("heading", { name: "New since 1.5.1" })).toBeInTheDocument();
    expect(within(previous!).getByText("Family Interview Studio")).toBeInTheDocument();
    expect(within(previous!).getByText("Some risk results differ from 1.5.1")).toBeInTheDocument();
    expect(screen.getAllByText("Latest")).toHaveLength(1);
  });

  it("renders refreshed What's New changelog without raw markdown or LaTeX syntax", () => {
    render(<WhatsNewPage />);

    expect(screen.getByText("Version 1.5.1")).toBeInTheDocument();
    expect(screen.getByText("Version 1.5.0")).toBeInTheDocument();
    expect(screen.getByText("Version 1.4.2")).toBeInTheDocument();
    expect(screen.getByText("Version 1.4.1")).toBeInTheDocument();
    expect(screen.getByText("Chronicle Dashboard & Viewport-Pinned Collapsible App Shell")).toBeInTheDocument();
    expect(screen.getByText("On-Canvas Quick Settings & Hover Hints")).toBeInTheDocument();
    expect(screen.queryByText(/\$F\$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/`4m`/)).not.toBeInTheDocument();
  });
});
