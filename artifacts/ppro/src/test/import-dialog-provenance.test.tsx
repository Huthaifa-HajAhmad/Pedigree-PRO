import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ImportDialog } from "@/components/ImportDialog";
import {
  initDb,
  create_pedigree,
  create_patient,
  delete_pedigree,
  export_pedigree_ppro,
  get_pedigree,
  import_pedigree_native,
  list_pedigrees,
  update_pedigree,
} from "@workspace/browser-backend";
import { generateEd25519Keypair, computeHash, signData } from "@workspace/crypto";

// Shared mock state. `vi.hoisted` keeps these values available to the mock
// factories below, which run before the imports above.
const h = vi.hoisted(() => ({
  profiles: [] as Array<{ id: string; public_key: string }>,
  patients: [] as Array<{ id: number; first_name: string; last_name: string }>,
  importPedigreeNative: vi.fn(),
  importPedigreeFromJson: vi.fn(),
  signCanvasHash: vi.fn(),
  createPedigree: vi.fn(),
  updatePedigree: vi.fn(),
  openTab: vi.fn(),
  navigate: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@workspace/api-client-react", () => ({
  queryKeys: {
    pedigrees: ["pedigrees"],
    dashboardStats: ["dashboardStats"],
    recentActivity: ["recentActivity"],
  },
  useListPatients: () => ({ data: h.patients }),
  useListProfiles: () => ({ data: h.profiles }),
  useCreatePedigree: () => ({ mutate: h.createPedigree }),
  useUpdatePedigree: () => ({ mutateAsync: h.updatePedigree }),
  signCanvasHash: h.signCanvasHash,
  importPedigreeNative: h.importPedigreeNative,
  importPedigreeFromJson: h.importPedigreeFromJson,
  isTauriRuntime: () => false,
}));
vi.mock("wouter", () => ({ useLocation: () => ["/", h.navigate] }));
vi.mock("@/hooks/use-pedigree-tabs", () => ({ usePedigreeTabs: () => ({ openTab: h.openTab }) }));
vi.mock("@/hooks/use-toast", () => ({ toast: h.toast }));

/** Builds a genuine signed .ppro export whose canvas is unique to this test. */
async function makeSignedExport() {
  const creator = await generateEd25519Keypair();
  const canvasJson = JSON.stringify({
    nodes: [{ id: "n1", type: "male", affected: false, carrier: false, deceased: false, proband: true, label: `P-${Math.random()}`, age: "34", x: 100, y: 100 }],
    edges: [],
    annotations: [],
  });
  const signature = await signData(computeHash(canvasJson), creator.privateKey);
  const pedigree = create_pedigree({
    title: "Signed family",
    canvas_data: canvasJson,
    creator_key: creator.publicKey,
    creator_signature: signature,
  });
  const text = export_pedigree_ppro({ pedigree_id: pedigree.id, exporter_key: creator.publicKey });
  // Removed so the import is a new pedigree, not a duplicate of this source.
  delete_pedigree({ id: pedigree.id });
  return { creatorKey: creator.publicKey, text };
}

function renderDialog() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ImportDialog>
        <button type="button">Open import</button>
      </ImportDialog>
    </QueryClientProvider>
  );
}

/** Opens the dialog, picks a file, and waits until the preview's Import button appears. */
async function chooseFile(file: File) {
  fireEvent.click(screen.getByRole("button", { name: "Open import" }));
  const input = await screen.findByTestId("file-input");
  fireEvent.change(input, { target: { files: [file] } });
  return screen.findByTestId("button-confirm-import");
}

function pproFile(text: string) {
  return new File([text], "family.ppro", { type: "application/json" });
}

describe("ImportDialog .ppro provenance", () => {
  let profileKey: string;

  beforeAll(async () => {
    await initDb();
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    // Route the browser import through the real backend, as the app does.
    h.importPedigreeNative.mockImplementation((content: string, importerKey: string) =>
      import_pedigree_native({ path: content, importer_key: importerKey })
    );
    h.updatePedigree.mockImplementation(({ id, input }: { id: number; input: Parameters<typeof update_pedigree>[0]["input"] }) =>
      update_pedigree({ id, input })
    );
    h.patients = [];
    const profile = await generateEd25519Keypair();
    profileKey = profile.publicKey;
    h.profiles = [{ id: "local-profile", public_key: profileKey }];
  });

  it("does not label a tampered signed file as verified and creates nothing", async () => {
    const exported = await makeSignedExport();
    const tampered = JSON.parse(exported.text);
    tampered.pedigree.canvas_data.nodes[0].label = "Edited after signing";
    const before = list_pedigrees().length;

    renderDialog();
    fireEvent.click(await chooseFile(pproFile(JSON.stringify(tampered))));

    expect(await screen.findByText(/does not match its recorded hash/)).toBeInTheDocument();
    expect(screen.queryByText("Verified")).toBeNull();
    expect(screen.queryByText(/provenance verified/i)).toBeNull();
    expect(list_pedigrees().length).toBe(before);
  });

  it("does not label an unsigned file as verified", async () => {
    const exported = await makeSignedExport();
    const unsigned = JSON.parse(exported.text);
    unsigned.provenance.creator_signature = null;
    unsigned.pedigree.canvas_hash = null;
    unsigned.pedigree.canvas_data.nodes[0].label = "Unsigned edit";

    renderDialog();
    fireEvent.click(await chooseFile(pproFile(JSON.stringify(unsigned))));

    expect(await screen.findByText("No creator signature")).toBeInTheDocument();
    expect(screen.queryByText("Verified")).toBeNull();
  });

  it("keeps the original creator and does not record the local profile as creator", async () => {
    const exported = await makeSignedExport();

    renderDialog();
    fireEvent.click(await chooseFile(pproFile(exported.text)));

    expect(await screen.findByText("Verified")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open pedigree" }));

    const openedId = h.openTab.mock.calls[0]![0] as number;
    const stored = get_pedigree({ id: openedId });
    expect(stored.creator_key).toBe(exported.creatorKey);
    expect(stored.creator_key).not.toBe(profileKey);
    expect(stored.creator_signature).not.toBeNull();
  });

  it("shows an error and returns to the preview when the checked import fails", async () => {
    const exported = await makeSignedExport();
    h.importPedigreeNative.mockRejectedValueOnce(new Error("disk full"));

    renderDialog();
    fireEvent.click(await chooseFile(pproFile(exported.text)));

    expect(await screen.findByText(/could not be imported: disk full/)).toBeInTheDocument();
    expect(screen.getByTestId("button-confirm-import")).toBeInTheDocument();
    expect(screen.queryByText(/importing pedigree/i)).toBeNull();
  });

  it("shows an error and returns to the preview when a .ped import cannot read the signing key", async () => {
    h.signCanvasHash.mockRejectedValueOnce(new Error("keychain locked"));

    renderDialog();
    fireEvent.click(await chooseFile(new File(["FAM1 IND1 0 0 1 2\n"], "family.ped", { type: "text/plain" })));

    expect(await screen.findByText(/keychain locked/)).toBeInTheDocument();
    expect(screen.getByTestId("button-confirm-import")).toBeInTheDocument();
    expect(screen.queryByText(/importing pedigree/i)).toBeNull();
    expect(h.createPedigree).not.toHaveBeenCalled();
  });

  it("does not claim provenance is verified before the file is checked", async () => {
    const exported = await makeSignedExport();

    renderDialog();
    await chooseFile(pproFile(exported.text));

    expect(screen.queryByText(/provenance verified/i)).toBeNull();
    expect(screen.queryByText(/signature verification/i)).toBeNull();
  });

  it("passes the local profile's public key as the importer", async () => {
    const exported = await makeSignedExport();

    renderDialog();
    fireEvent.click(await chooseFile(pproFile(exported.text)));
    await screen.findByText("Verified");

    expect(h.importPedigreeNative).toHaveBeenCalledWith(expect.any(String), profileKey);
  });

  it("lets the user change the title and link a patient, then applies both after a checked import", async () => {
    const patient = create_patient({ first_name: "Ada", last_name: "Lovelace" });
    h.patients = [{ id: patient.id, first_name: "Ada", last_name: "Lovelace" }];
    const exported = await makeSignedExport();

    renderDialog();
    const confirm = await chooseFile(pproFile(exported.text));
    fireEvent.change(screen.getByTestId("input-import-title"), { target: { value: "Renamed family" } });
    fireEvent.change(screen.getByTestId("select-import-patient"), { target: { value: String(patient.id) } });
    fireEvent.click(confirm);

    expect(await screen.findByText("Verified")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open pedigree" }));

    const stored = get_pedigree({ id: h.openTab.mock.calls[0]![0] as number });
    expect(stored.title).toBe("Renamed family");
    expect(stored.patient_id).toBe(patient.id);
    expect(stored.creator_signature).not.toBeNull();
    expect(stored.creator_key).toBe(exported.creatorKey);
  });

  it("opens the existing copy and leaves its title alone when the file is already in the library", async () => {
    const exported = await makeSignedExport();
    // Import once so the library already holds this pedigree.
    const original = await import_pedigree_native({ path: exported.text, importer_key: profileKey });
    const before = list_pedigrees().length;

    renderDialog();
    const confirm = await chooseFile(pproFile(exported.text));
    fireEvent.change(screen.getByTestId("input-import-title"), { target: { value: "Should not be applied" } });
    fireEvent.click(confirm);

    await vi.waitFor(() => expect(h.openTab).toHaveBeenCalledWith(original.id, original.title));
    expect(h.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        description: "This pedigree is already in your library — opened the existing copy.",
      })
    );
    expect(get_pedigree({ id: original.id }).title).toBe("Signed family");
    expect(list_pedigrees().length).toBe(before);
  });
});
