import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { create_pedigree, initDb, list_pedigrees } from "@workspace/browser-backend";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DeletePedigreeDialog } from "@/components/share/DeletePedigreeDialog";
import { addShareLink, loadShareLinks } from "@/components/share/share-storage";

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const exists = (id: number) => list_pedigrees().some((pedigree) => pedigree.id === id);

let pedigreeId: number;
let revoked: string[];
/** Tokens the relay refuses to revoke, as if the connection broke. */
let unreachable: Set<string>;
const onClose = vi.fn();
const onDeleted = vi.fn();

async function remember(token: string) {
  await addShareLink(pedigreeId, {
    token,
    shareUrl: `https://app.example/share/${token}#key=k`,
    revokeToken: `revoke-${token}`,
    expiresAt: inDays(7),
  });
}

function openDialog() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DeletePedigreeDialog pedigree={{ id: pedigreeId, title: "Family A" }} onClose={onClose} onDeleted={onDeleted} />
    </QueryClientProvider>,
  );
}

const clickDelete = () => fireEvent.click(screen.getByRole("button", { name: "Delete" }));

beforeAll(() => initDb());

beforeEach(() => {
  localStorage.clear();
  revoked = [];
  unreachable = new Set();
  onClose.mockClear();
  onDeleted.mockClear();
  pedigreeId = create_pedigree({ title: "Family A", canvas_data: '{"nodes":[],"edges":[]}', creator_key: "me" }).id;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit) => {
      const { share_token } = JSON.parse(String(init.body));
      if (unreachable.has(share_token)) throw new TypeError("Failed to fetch");
      revoked.push(share_token);
      return new Response(null, { status: 204 });
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe("deleting a pedigree that was shared", () => {
  it("asks nothing about links when there are none", async () => {
    openDialog();
    clickDelete();
    await waitFor(() => expect(onDeleted).toHaveBeenCalledWith(pedigreeId));
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(exists(pedigreeId)).toBe(false);
    expect(revoked).toEqual([]);
  });

  it("revokes every active link by default", async () => {
    await remember("first");
    await remember("second");
    openDialog();
    expect(await screen.findByText(/2 share links still work/)).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Keep/ })).not.toBeChecked();

    clickDelete();
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect([...revoked].sort()).toEqual(["first", "second"]);
    expect(exists(pedigreeId)).toBe(false);
    expect(await loadShareLinks(pedigreeId)).toEqual([]);
  });

  it("revokes the links even when Delete is clicked before they are shown", async () => {
    await remember("first");
    openDialog();
    clickDelete();
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(revoked).toEqual(["first"]);
  });

  it("leaves the links working when the sender chooses that", async () => {
    await remember("first");
    openDialog();
    fireEvent.click(await screen.findByRole("checkbox", { name: /Keep/ }));
    clickDelete();
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(revoked).toEqual([]);
    expect(exists(pedigreeId)).toBe(false);
  });

  it("keeps the pedigree and the links that could not be revoked", async () => {
    await remember("first");
    await remember("second");
    unreachable.add("first");
    openDialog();
    await screen.findByText(/2 share links still work/);
    clickDelete();

    expect(await screen.findByRole("alert")).toHaveTextContent(/pedigree was not deleted/);
    expect(onDeleted).not.toHaveBeenCalled();
    expect(exists(pedigreeId)).toBe(true);
    expect((await loadShareLinks(pedigreeId)).map((link) => link.token)).toEqual(["first"]);
    expect(screen.getByText(/1 share link still works/)).toBeInTheDocument();

    unreachable.clear();
    clickDelete();
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(exists(pedigreeId)).toBe(false);
  });

  it("says when an old link cannot be turned off, and deletes without calling the relay", async () => {
    await remember("x".repeat(200));
    openDialog();
    expect(await screen.findByText(/cannot be turned off/)).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).toBeNull();
    clickDelete();
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(revoked).toEqual([]);
  });
});
