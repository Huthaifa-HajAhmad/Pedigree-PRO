import { test, expect, type Page } from "@playwright/test";

interface SeededProfile {
  id: string;
  public_key: string;
}

async function seedEmptyPedigree(page: Page, title: string): Promise<number> {
  await page.goto("/");
  await page.waitForLoadState("networkidle");

  return page.evaluate(async (pedTitle) => {
    const client = (
      window as unknown as {
        apiClient?: {
          getBackendInitError: () => Error | null;
          listProfiles: () => Promise<SeededProfile[]>;
          createProfile: (input: { display_name: string; role_label: string }) => Promise<SeededProfile>;
          switchProfile: (id: string) => Promise<SeededProfile>;
          createPedigree: (input: {
            title: string;
            creator_key: string;
            canvas_data: string;
          }) => Promise<{ id: number }>;
        };
      }
    ).apiClient;
    if (!client) throw new Error("window.apiClient not exposed (build with VITE_E2E=1)");

    for (let attempt = 0; attempt < 25; attempt++) {
      try {
        const initErr = client.getBackendInitError();
        if (initErr) throw initErr;

        const profiles = await client.listProfiles();
        const active =
          profiles[0] ??
          (await client.createProfile({
            display_name: "Dr. E2E Clinician",
            role_label: "Clinical Geneticist",
          }));
        await client.switchProfile(active.id);

        const ped = await client.createPedigree({
          title: pedTitle,
          creator_key: active.public_key || "",
          canvas_data: JSON.stringify({ nodes: [], edges: [], annotations: [] }),
        });
        return ped.id;
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    throw new Error("Timed out waiting for browser backend readiness");
  }, title);
}

// Side panels slide in and out, so the canvas width changes for a moment.
// Wait until two readings taken 200 ms apart agree before using the width.
async function settledCanvasWidth(page: Page): Promise<number> {
  const canvas = page.locator("svg[data-pedigree-canvas]");
  let previous = -1;
  let settled = -1;
  await expect
    .poll(
      async () => {
        const width = (await canvas.boundingBox())?.width ?? -1;
        const isStable = width > 0 && Math.abs(width - previous) < 0.5;
        previous = width;
        if (isStable) settled = width;
        return isStable;
      },
      { intervals: [200], timeout: 5_000 },
    )
    .toBe(true);
  return settled;
}

async function focusPerson(page: Page, id: string) {
  await page.getByTestId("find-person").click();
  await page.getByTestId("person-option-" + id).click();
  // The list fades out, and its buttons can match later steps until it is gone.
  await expect(page.getByTestId("person-option-" + id)).toHaveCount(0);
}
async function openInterviewOnEmptyCanvas(page: Page, title: string) {
  const pedigreeId = await seedEmptyPedigree(page, title);
  await page.goto(`/pedigrees/${pedigreeId}`);
  await page.waitForLoadState("networkidle");
  await expect(page.locator("svg[data-pedigree-canvas]")).toBeVisible({ timeout: 10_000 });
  await page.getByTestId("button-start-family-interview").click();
  await expect(page.getByTestId("interview-top-hud")).toBeVisible();
  await expect(page.getByTestId("interview-flight-deck")).toBeVisible();
  return pedigreeId;
}

test.describe("Family Interview Studio E2E suite", () => {
  test("desktop studio flow: seeds base family, halo batch & wave, keypad, chips, questions, summary, gates PropertiesPanel, and persists", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openInterviewOnEmptyCanvas(page, "Desktop Family Interview E2E");

    await expect(page.locator('g[role="img"]')).toHaveCount(7);
    await expect(page.locator('g[data-placeholder="true"]')).toHaveCount(6);
    await expect(page.getByTestId("input-node-label")).toHaveCount(0);

    await expect(page.getByRole("heading", { name: "Family interview", exact: true })).toBeVisible();
    await expect(page.getByText("What is the proband’s sex?")).toBeVisible();
    await expect(page.getByTestId("button-family-sex-unknown")).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByRole("button", { name: "Add sister", exact: true })).toBeVisible();
    const sister = page.getByTestId("halo-add-sister");
    await sister.click({ button: "right" });
    await page.keyboard.press("Escape");
    await expect(page.locator('g[role="img"]')).toHaveCount(7);

    const divider = page.getByRole("separator", { name: "Interview panel width" });
    const panel = page.getByTestId("interview-flight-deck");
    const width = (await panel.boundingBox())!.width;
    await divider.press("ArrowLeft");
    expect((await panel.boundingBox())!.width).toBeGreaterThan(width);
    await divider.press("Home");
    // Set Proband sex Female & add 2 sisters in a single Spatial Halo burst
    await page.getByTestId("button-family-sex-female").click();
    await focusPerson(page, "proband");
    await page.getByTestId("halo-burst-female-2").click();
    await expect(page.locator('g[role="img"]')).toHaveCount(9);

    // Confirm unasked siblings via Healthy Sibship Wave on Proband
    await focusPerson(page, "proband");
    const waveBtn = page.getByTestId("button-clear-unasked-siblings");
    await expect(waveBtn).toContainText("Mark 2 sibs unaffected");
    await waveBtn.click();
    await expect(waveBtn).toHaveCount(0);

    // Enter age ~45 via keypad on Proband & add free-text feature
    await focusPerson(page, "proband");
    await page.getByTestId("button-age-trigger").click();
    await page.getByRole("button", { name: "~", exact: true }).click();
    await page.getByRole("button", { name: "4", exact: true }).click();
    await page.getByRole("button", { name: "5", exact: true }).click();
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect(page.getByTestId("button-age-trigger")).toContainText("~45");

    const featureInput = page.getByPlaceholder("+ Add feature");
    await featureInput.fill("Progressive myopia");
    await featureInput.press("Enter");
    await expect(page.getByTestId("chip-family-feature-0")).toBeVisible();

    await expect(page.getByTestId("input-interview-shorthand")).toHaveCount(0);
    await page.getByTestId("button-family-status-affected").click();
    await expect(page.getByTestId("button-family-status-affected")).toHaveAttribute("aria-pressed", "true");

    // Switch to Sweep, answer with hotkey "1", and check Summary Finale
    await page.getByTestId("tab-family-sweep").click();
    await expect(page.getByTestId("sweep-card")).toBeVisible();
    await page.getByRole("button", { name: "العربية" }).click();
    await expect(page.getByTestId("question-ar")).toContainText("الأم");
    await page.keyboard.press("1");
    await page.getByTestId("tab-family-summary").click();
    await expect(page.getByTestId("interview-summary-finale")).toBeVisible();

    await expect(page.getByTestId("button-toggle-interview-roster")).toHaveCount(0);
    // PropertiesPanel stays gated until Advanced is clicked
    await expect(page.getByTestId("input-node-label")).toHaveCount(0);
    await page.getByTestId("tab-family-listen").click();
    await focusPerson(page, "proband");
    await page.getByTestId("button-more-details").click();
    await page.getByTestId("button-family-advanced").click();
    await expect(page.getByTestId("input-node-label")).toBeVisible();

    // Persistence across reload
    await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(800);
    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(page.locator('g[role="img"]')).toHaveCount(9);
  });

  test("consanguinity Couple Loom (First cousins with ghost preview) and Same person atomic merge with Ctrl+Z undo", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openInterviewOnEmptyCanvas(page, "Consanguinity & Merge E2E");

    await page.getByTestId("button-family-sex-female").click();
    await focusPerson(page, "proband");
    await page.getByTestId("halo-add-partner").click();
    const countWithPartner = await page.locator('g[role="img"]').count();
    expect(countWithPartner).toBe(8);

    // Open canvas Couple Loom on proband & partner union, hover First cousins for ghost preview, then commit
    const partnerBadge = page.locator('[data-testid^="couple-loom-badge-"]').last();
    await partnerBadge.click();
    await expect(page.getByTestId("consanguinity-loom-popover")).toBeVisible();
    const handle = page.getByRole("button", { name: "Move relationship window" });
    const start = await handle.boundingBox();
    await page.mouse.move(start!.x + 16, start!.y + 12);
    await page.mouse.down();
    await page.mouse.move(start!.x + 16, start!.y + 62, { steps: 5 });
    await page.mouse.up();
    expect((await handle.boundingBox())!.y).toBeGreaterThan(start!.y + 35);
    const firstCousinsBtn = page.getByRole("button", { name: /^First cousins$/i });
    await firstCousinsBtn.hover();
    await expect(page.locator('[data-testid="ghost-preview-layer"]')).toHaveCount(1);
    await firstCousinsBtn.click();
    await page.getByRole("button", { name: "Mother's side" }).click();

    const countAfterConsang = await page.locator('g[role="img"]').count();
    expect(countAfterConsang).toBeGreaterThan(countWithPartner);

    // Add 2 brothers via Spatial Halo and merge the second into the first, then Ctrl+Z undo
    await focusPerson(page, "proband");
    await page.getByTestId("halo-add-brother").click();
    await page.getByLabel("Person name or label").fill("Merge Target Bro");
    await focusPerson(page, "proband");
    await page.getByTestId("halo-add-brother").click();

    const beforeMergeCount = await page.locator('g[role="img"]').count();
    await page.getByTestId("button-more-details").click();
    await page.getByTestId("button-same-person").click();
    await page.getByRole("button", { name: /^Merge Target Bro/ }).click();
    await expect(page.locator('g[role="img"]')).toHaveCount(beforeMergeCount - 1);

    await page.keyboard.press("Control+z");
    await expect(page.locator('g[role="img"]')).toHaveCount(beforeMergeCount);
  });

  test("tablet 768x1024 keeps full-width SVG, meets 44x44 touch targets in Studio and shows bilingual relations, and toggles cleanly", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await openInterviewOnEmptyCanvas(page, "Tablet Drawer E2E");

    const openWidth = await settledCanvasWidth(page);
    expect(openWidth).toBeGreaterThanOrEqual(700);

    // Check 44x44 touch target bounds on visible interactive buttons across Studio HUD & Flight Deck
    const panelButtons = page.locator('[data-family-panel="true"] button:visible');
    const btnCount = await panelButtons.count();
    expect(btnCount).toBeGreaterThan(5);
    for (let i = 0; i < btnCount; i++) {
      const box = await panelButtons.nth(i).boundingBox();
      if (box) {
        expect(box.height).toBeGreaterThanOrEqual(43.5);
        expect(box.width).toBeGreaterThanOrEqual(43.5);
      }
    }

    // Close Studio via top HUD close button and re-open via compact pill without resizing SVG
    await page.getByTestId("button-close-family-panel").click();
    await expect(page.locator('[data-family-panel="true"]')).toHaveCount(0);

    const closedWidth = await settledCanvasWidth(page);
    expect(closedWidth).toBeCloseTo(openWidth, 1);

    const pill = page.getByTestId("button-family-drawer-pill");
    await expect(pill).toBeVisible();
    await expect(pill).toContainText("Family ·");
    await pill.click();
    await expect(page.getByTestId("interview-flight-deck")).toBeVisible();

    await page.getByTestId("tab-family-relations").click();
    await page.getByRole("button", { name: "العربية" }).click();
    await expect(page.getByText("أم", { exact: true })).toBeVisible();
    await page.getByTestId("relation-mgm").focus();
    await expect(page.getByTestId("relation-trace").locator("text")).toHaveCount(3);
    await page.getByTestId("paths-mother").click();
    await expect(page.getByTestId("connection-path")).toHaveCount(2);
    await page.getByTestId("connection-path").last().click();
    await expect(page.getByTestId("relation-trace").locator("text")).toHaveCount(3);
    await page.getByTestId("back-relations").click();
    await page.getByTestId("relation-mother").click();
    await expect(page.getByTestId("relation-mgm")).toContainText("Mother");
    await page.getByRole("button", { name: "العربية" }).click();
    await expect(page.locator('bdi[lang="ar"]')).toHaveCount(0);
  });

  test("zero-PHI logging check across console output and diagnostics report", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const consoleLogs: string[] = [];
    page.on("console", (msg) => consoleLogs.push(msg.text()));

    await openInterviewOnEmptyCanvas(page, "Zero PHI E2E");
    await page.getByLabel("Person name or label").fill("SYNTH_PATIENT_991");
    const featureInput = page.getByPlaceholder("+ Add feature");
    await featureInput.fill("SYNTH_PHENOTYPE_882");
    await featureInput.press("Enter");
    await page.getByTestId("button-more-details").click();
    await page.getByLabel("Clinical notes").fill("SYNTH_CLINICAL_NOTE_773");

    await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 10_000 });

    const diagReport = await page.evaluate(
      () => (window as unknown as { getDiagnosticsReport?: () => string }).getDiagnosticsReport?.() ?? "",
    );
    const combined = `${consoleLogs.join("\n")}\n${diagReport}`;
    for (const secret of ["SYNTH_PATIENT_991", "SYNTH_PHENOTYPE_882", "SYNTH_CLINICAL_NOTE_773"]) {
      expect(combined).not.toContain(secret);
    }
  });

  test("speed check: builds a 20-node 3-generation family via Studio bursts and halo taps in well under 30s with overlap-free layout", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openInterviewOnEmptyCanvas(page, "20-Node Speed E2E");

    const startedAt = Date.now();
    await page.getByTestId("button-family-sex-female").click();

    // Add 3 sisters and 2 brothers to proband via 2 single-tap burst chips (7 -> 12 nodes)
    await focusPerson(page, "proband");
    await page.getByTestId("halo-burst-female-3").click();
    await focusPerson(page, "proband");
    await page.getByTestId("halo-burst-male-2").click();

    // Add partner + 3 children (12 -> 16 nodes)
    await focusPerson(page, "proband");
    await page.getByTestId("halo-add-partner").click();
    for (let i = 0; i < 3; i++) {
      await focusPerson(page, "proband");
      await page.getByTestId("halo-add-child").click();
    }

    // Add 2 maternal aunts & 2 paternal uncles via burst chips (16 -> 20 nodes)
    await focusPerson(page, "mother");
    await page.getByTestId("halo-burst-female-2").click();
    await focusPerson(page, "father");
    await page.getByTestId("halo-burst-male-2").click();

    const elapsedMs = Date.now() - startedAt;
    await expect(page.locator('g[role="img"]')).toHaveCount(20);
    expect(elapsedMs).toBeLessThan(30_000);

    // Assert zero horizontal node collisions on any generation row
    const coords = await page.locator('g[role="img"][id^="node-shape-"]').evaluateAll((els) =>
      els
        .map((el) => {
          const tf = el.getAttribute("transform") ?? "";
          const m = tf.match(/translate\(([-0-9.]+)[,\s]+([-0-9.]+)\)/);
          return m ? { x: parseFloat(m[1]!), y: parseFloat(m[2]!) } : null;
        })
        .filter((pt): pt is { x: number; y: number } => pt !== null),
    );
    expect(coords).toHaveLength(20);
    const byRow = new Map<number, number[]>();
    for (const pt of coords) {
      const rowY = Math.round(pt.y / 10) * 10;
      const xs = byRow.get(rowY) ?? [];
      xs.push(pt.x);
      byRow.set(rowY, xs);
    }
    for (const xs of byRow.values()) {
      xs.sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i += 1) {
        expect(xs[i]! - xs[i - 1]!).toBeGreaterThanOrEqual(42);
      }
    }
  });
});

test("summary explains a conflicting age and opens the parent for correction", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 820 });
  await openInterviewOnEmptyCanvas(page, "Interview review");
  async function age(digit: string) {
    await page.getByTestId("button-age-trigger").click();
    await page.getByRole("button", { name: "Clear", exact: true }).click();
    await page.getByRole("button", { name: digit, exact: true }).click();
    await page.getByRole("button", { name: "Done", exact: true }).click();
  }
  await age("8");
  await focusPerson(page, "mother");
  await age("2");
  await page.getByTestId("tab-family-summary").click();
  const issue = page.getByTestId("review-parentAge");
  await expect(issue).toContainText("Mother");
  await expect(issue).toContainText("Proband");
  await issue.getByRole("button", { name: /Mother/ }).click();
  await expect(page.getByTestId("tab-family-listen")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("button-age-trigger")).toContainText("2y");
  await page.getByTestId("button-age-trigger").click();
  await page.getByRole("button", { name: "9", exact: true }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByTestId("tab-family-summary").click();
  await expect(page.getByTestId("interview-review")).toBeVisible();
  await expect(issue).toHaveCount(0);
  await page.getByText("Unanswered by person").click();
  await expect(page.getByTestId("open-mother")).toContainText("Clinical status");
  await expect(page.getByTestId("open-mother")).not.toContainText("Age");

  const marker = page.getByTestId("review-mark-mother");
  await expect(marker).toHaveAccessibleName(/Mother.*Clinical status/);
  const toggle = page.getByTestId("toggle-branch-map");
  await toggle.click();
  await expect(marker).toHaveCount(0);
  await toggle.click();
  await marker.click();
  await expect(page.getByTestId("tab-family-listen")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("button-age-trigger")).toContainText("29y");
  await expect(marker).toHaveCount(0);
});

test("closing the interview explains the dashed relatives, and editing one records them", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openInterviewOnEmptyCanvas(page, "Unasked Relatives E2E");
  const dashed = page.locator('g[data-placeholder="true"]');
  const note = page.getByTestId("unasked-relatives-note");
  await expect(note).toHaveCount(0);

  await page.getByTestId("button-close-family-panel").click();
  await expect(note).toContainText("6 relatives not asked about yet");

  // The father's status is unknown, so no status is chosen until the clinician picks one.
  await page.locator("#node-shape-father").click();
  const unaffected = page.getByTestId("button-status-unaffected");
  await expect(unaffected).toHaveAttribute("aria-pressed", "false");
  await unaffected.click();
  await expect(unaffected).toHaveAttribute("aria-pressed", "true");
  await expect(dashed).toHaveCount(5);
  await expect(note).toContainText("5 relatives");

  await note.getByRole("button", { name: "Resume interview" }).click();
  await expect(page.getByTestId("interview-flight-deck")).toBeVisible();
  await expect(note).toHaveCount(0);
  await page.getByTestId("button-close-family-panel").click();

  await note.getByRole("button", { name: "Remove" }).click();
  await expect(page.locator('g[role="img"]')).toHaveCount(2);
  await expect(note).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(page.locator('g[role="img"]')).toHaveCount(7);
  await expect(dashed).toHaveCount(5);

  // On a phone the minimap must not cover the note's buttons.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.keyboard.press("Escape");
  await note.getByRole("button", { name: "Remove" }).click();
  await expect(note).toHaveCount(0);
});

test("recording a grandparent keeps every line straight down from the couple", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openInterviewOnEmptyCanvas(page, "Recorded Grandparent E2E");
  await page.getByTestId("button-close-family-panel").click();
  await page.locator("#node-shape-pgf").click();
  await page.getByTestId("button-status-affected").click();
  await expect(page.locator('g[data-placeholder="true"]')).toHaveCount(4);

  // Both recorded lines (grandfather to father, father to proband) are single vertical lines.
  const recordedLines = page.locator("svg[data-pedigree-canvas] path[data-export-d]:not([stroke='transparent'])");
  await expect(recordedLines).toHaveCount(2);
  for (const line of await recordedLines.all()) {
    expect(await line.getAttribute("d")).toMatch(/^M (\S+) \S+ L \1 \S+$/);
  }
});
