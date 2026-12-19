import { readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { FakeRelay } from "./fixtures/relay";

interface ShareClient {
  createPedigree: (input: { title: string; creator_key: string; canvas_data: string }) => Promise<{ id: number }>;
  listProfiles: () => Promise<Array<{ public_key: string }>>;
}

const person = (id: string, type: string, x: number) => ({
  id,
  type,
  affected: id === "p1",
  carrier: false,
  deceased: false,
  proband: id === "p1",
  label: "",
  age: "40",
  x,
  y: 200,
});

async function createProfile(page: Page, name: string, finish = "Open workspace") {
  await page.getByLabel("Your name").fill(name);
  await page.getByRole("button", { name: "Create profile" }).click();
  await page.getByRole("button", { name: finish }).click();
}

async function openShareWindow(page: Page, title: string) {
  await page.goto("/");
  await createProfile(page, "Dr. Ada Sender");
  const id = await page.evaluate(
    async ([pedigreeTitle, canvas]) => {
      const client = (window as unknown as { apiClient: ShareClient }).apiClient;
      const [profile] = await client.listProfiles();
      return (
        await client.createPedigree({
          title: pedigreeTitle!,
          creator_key: profile!.public_key,
          canvas_data: canvas!,
        })
      ).id;
    },
    [
      title,
      JSON.stringify({ nodes: [person("p1", "female", 200), person("p2", "male", 320)], edges: [], annotations: [] }),
    ],
  );
  // Stay inside the app: the database is written to disk with a short delay, so a reload here could lose the chart.
  await page.evaluate((path) => window.history.pushState(null, "", path), `/pedigrees/${id}`);
  await page.getByTestId("button-share").click();
  await expect(page.getByRole("dialog", { name: "Share pedigree" })).toBeVisible();
}

async function createLink(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Create link", exact: true }).click();
  const row = page.getByTestId("share-link-row").first();
  await expect(page.getByText("Link created.")).toBeVisible();
  return (await row.locator("p[title]").getAttribute("title"))!;
}

test.describe("Sharing a pedigree by link", () => {
  let relay: FakeRelay;

  test.beforeEach(async ({ context }) => {
    relay = new FakeRelay();
    await relay.attach(context);
  });

  test("every active link stays listed and can be revoked on its own", async ({ page }) => {
    await openShareWindow(page, "Two links");
    await createLink(page);

    await page.getByRole("button", { name: "Create another link" }).click();
    await page.getByLabel("Link expires after").click();
    await page.getByRole("option", { name: "30 days" }).click();
    await createLink(page);

    const rows = page.getByTestId("share-link-row");
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText("Expires in 30 days");
    await expect(rows.nth(1)).toContainText("Expires in 7 days");

    // The older link is still known after a reload.
    await page.reload();
    await page.getByTestId("button-share").click();
    await expect(rows).toHaveCount(2);
    await rows.nth(1).getByRole("button", { name: "Revoke" }).click();
    await expect(page.getByText("Link revoked.")).toBeVisible();
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText("Expires in 30 days");
    expect(relay.shares.size).toBe(1);
  });

  test("deleting a pedigree turns its links off, and never leaves them behind by accident", async ({ page }) => {
    await openShareWindow(page, "To delete");
    const id = page.url().split("/").pop()!;
    await createLink(page);
    await page.keyboard.press("Escape");
    await page.getByTestId("button-delete-pedigree").click();
    const dialog = page.getByRole("dialog", { name: "Delete pedigree" });
    await expect(dialog.getByText("1 share link still works.")).toBeVisible();

    relay.online = false;
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(dialog.getByRole("alert")).toContainText("the pedigree was not deleted");
    await dialog.getByRole("button", { name: "Cancel" }).click();

    // The same question is asked on the Pedigrees page.
    relay.online = true;
    await page.evaluate(() => window.history.pushState(null, "", "/pedigrees"));
    await page.getByTestId(`button-delete-${id}`).click();
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId(`button-delete-${id}`)).toHaveCount(0);
    expect(relay.shares.size).toBe(0);
  });

  test("without the relay no link is made and the file export is offered", async ({ page }) => {
    relay.online = false;
    await openShareWindow(page, "Offline");
    await page.getByRole("button", { name: "Create link", exact: true }).click();

    await expect(page.getByText("No link was created")).toBeVisible();
    await expect(page.getByTestId("share-link-row")).toHaveCount(0);

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save without a password" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("Offline.ppro");
    expect(JSON.parse(readFileSync(await file.path(), "utf8")).pedigree.title).toBe("Offline");

    // The same file with a password: nothing readable inside, and it imports again.
    const password = "four quiet green rivers";
    const lockedDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save with a password" }).click();
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Repeat the password").fill(password);
    await page.getByRole("button", { name: "Save file" }).click();
    const locked = readFileSync(await (await lockedDownload).path());
    expect(locked.toString()).not.toContain("Offline");

    await page.keyboard.press("Escape");
    await page.evaluate(() => window.history.pushState(null, "", "/pedigrees"));
    await page.getByRole("button", { name: "Import", exact: true }).click();
    await page
      .getByTestId("file-input")
      .setInputFiles({ name: "locked.ppro", mimeType: "application/json", buffer: locked });
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Unlock" }).click();
    await expect(page.getByRole("dialog").locator('input[value="Offline"]')).toBeVisible();
  });

  test("a new visitor sees the pedigree without a profile and creates one only to save it", async ({
    page,
    browser,
  }) => {
    await openShareWindow(page, "For a colleague");
    const url = await createLink(page);

    const context = await browser.newContext();
    await relay.attach(context);
    const visitor = await context.newPage();
    await visitor.goto(url);

    await expect(visitor.getByRole("heading", { name: "For a colleague" })).toBeVisible();
    await expect(visitor.getByTestId("share-sender")).toContainText("Dr. Ada Sender (not verified)");
    await expect(visitor).not.toHaveURL(/#/);

    await visitor.getByRole("button", { name: "Save to My Pedigrees" }).click();
    await visitor.getByRole("button", { name: "Back to the shared pedigree" }).click();
    await expect(visitor.getByRole("heading", { name: "For a colleague" })).toBeVisible();

    await visitor.getByRole("button", { name: "Save to My Pedigrees" }).click();
    await createProfile(visitor, "Dr. Bo Visitor", "Save the pedigree");
    await expect(visitor).toHaveURL(/\/pedigrees\/\d+$/);
    await expect(visitor.locator('[id^="node-shape-"]')).toHaveCount(2);
    await context.close();
  });

  test("pasted links open inside the app, one after the other", async ({ page, browser }) => {
    await openShareWindow(page, "First chart");
    const first = await createLink(page);
    const otherContext = await browser.newContext();
    await relay.attach(otherContext);
    const other = await otherContext.newPage();
    await openShareWindow(other, "Second chart");
    const second = await createLink(other);
    await otherContext.close();

    const paste = async (link: string) => {
      await page.goto("/");
      await page.getByTestId("quick-open-share").click();
      await page.getByRole("textbox", { name: "Link" }).fill(link);
      await page.getByRole("button", { name: "Open", exact: true }).click();
    };

    await paste("https://example.com/not-a-share");
    await expect(page.getByText("This is not a complete Pedigree PRO share link.")).toBeVisible();

    // The host of the pasted link is never contacted: only the token and the key are used.
    await paste(first.replace("http://127.0.0.1:4173", "https://unknown-host.example"));
    await expect(page.getByRole("heading", { name: "First chart" })).toBeVisible();
    await page.getByRole("link", { name: "Close" }).click();
    await page.getByTestId("quick-open-share").click();
    await page.getByRole("textbox", { name: "Link" }).fill(second);
    await page.getByRole("button", { name: "Open", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Second chart" })).toBeVisible();
  });

  test("adding the missing key to the address opens the link", async ({ page }) => {
    await openShareWindow(page, "Cut link");
    const [address, key] = (await createLink(page)).split("#");
    await page.goto(address!);
    await expect(page.getByText(/locked for another person, or part of it is missing/)).toBeVisible();
    await page.evaluate((hash) => (window.location.hash = hash!), key);
    await expect(page.getByRole("heading", { name: "Cut link" })).toBeVisible();
  });
});
