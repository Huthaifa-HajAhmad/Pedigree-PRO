import { test, expect, type Page } from "@playwright/test";
import { FakeRelay } from "./fixtures/relay";

interface PedigreeClient {
  createPedigree: (input: { title: string; creator_key: string; canvas_data: string }) => Promise<{ id: number }>;
  listProfiles: () => Promise<Array<{ public_key: string }>>;
}

async function start(page: Page, name: string, path = "/") {
  await page.goto(path);
  await page.getByLabel("Your name").fill(name);
  await page.getByRole("button", { name: "Create profile" }).click();
  await page.getByRole("button", { name: "Open workspace" }).click();
}

/** Moves inside the app, because a page reload could come before the delayed database save. */
const go = (page: Page, path: string) => page.evaluate((to) => window.history.pushState(null, "", to), path);

async function readCode(page: Page) {
  await page.getByRole("button", { name: "Compare codes" }).click();
  return page.getByTestId("check-code").innerText();
}

test("two people connect once, compare codes, and share a link only one of them can open", async ({
  page: ada,
  context,
  browser,
}) => {
  const relay = new FakeRelay();
  await relay.attach(context);
  await start(ada, "Dr. Ada Sender");
  await ada.getByTestId("nav-colleagues").click();
  await ada.getByRole("button", { name: "Add colleague" }).click();
  await ada.getByLabel("Colleague’s name").fill("Bo from the clinic");
  await ada.getByRole("button", { name: "Create invite" }).click();
  const invite = (await ada.getByTestId("invite-url").getAttribute("title"))!;
  await ada.getByRole("button", { name: "Done" }).click();
  await expect(ada.getByTestId("colleague-row")).toContainText("Waiting for an answer.");

  // Bo opens the link on a new device, sets up a profile and accepts.
  const boContext = await browser.newContext();
  await relay.attach(boContext);
  const bo = await boContext.newPage();
  await start(bo, "Dr. Bo Visitor", invite);
  await expect(bo.getByRole("heading", { name: "Dr. Ada Sender wants to connect with you" })).toBeVisible();
  await expect(bo).not.toHaveURL(/#/);
  await bo.getByRole("button", { name: "Accept" }).click();
  await expect(bo.getByTestId("colleague-row")).toContainText("Dr. Ada Sender");

  // Ada's app looks for the answer again when the page is opened.
  await go(ada, "/pedigrees");
  await expect(ada.getByRole("heading", { name: "Pedigrees", exact: true })).toBeVisible();
  await go(ada, "/colleagues");
  await expect(ada.getByTestId("colleague-row")).toContainText("Codes not compared yet.");
  expect(relay.shares.size).toBe(0);

  const code = await readCode(ada);
  expect(code.replace(/\s/g, "")).toMatch(/^\d{24}$/);
  expect(await readCode(bo)).toBe(code);
  await ada.getByRole("button", { name: "The codes match" }).click();
  await expect(ada.getByTestId("colleague-row")).toContainText("Codes compared.");

  // Ada shares a pedigree by choosing the name.
  const id = await ada.evaluate(async () => {
    const client = (window as unknown as { apiClient: PedigreeClient }).apiClient;
    const [profile] = await client.listProfiles();
    const canvas_data = JSON.stringify({ nodes: [], edges: [], annotations: [] });
    return (await client.createPedigree({ title: "For Bo", creator_key: profile!.public_key, canvas_data })).id;
  });
  await go(ada, `/pedigrees/${id}`);
  await ada.getByTestId("button-share").click();
  await ada.getByLabel("Who can open the link").click();
  await ada.getByRole("option", { name: "Bo from the clinic" }).click();
  await ada.getByRole("button", { name: "Create link", exact: true }).click();
  const row = ada.getByTestId("share-link-row");
  await expect(row).toContainText("Only for Bo from the clinic");
  const link = (await row.locator("p[title]").getAttribute("title"))!;
  expect(link).not.toContain("#");

  await bo.keyboard.press("Escape");
  await go(bo, new URL(link).pathname);
  await expect(bo.getByRole("heading", { name: "For Bo" })).toBeVisible();

  const strangerContext = await browser.newContext();
  await relay.attach(strangerContext);
  const stranger = await strangerContext.newPage();
  await stranger.goto(link);
  await expect(stranger.getByText(/locked for another person/)).toBeVisible();
  await strangerContext.close();
  await boContext.close();
});
