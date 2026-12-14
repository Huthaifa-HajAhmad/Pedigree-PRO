import { fireEvent, render, screen } from "@testing-library/react";
import { bytesToBase64url } from "@workspace/crypto";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FeatureTourModal } from "@/components/FeatureTourModal";
import { formatRemainingExpiry, validateRecipientPublicKey } from "@/components/share/share-storage";
import { AutoLockModal } from "@/components/shared/AutoLockModal";
import { FormLayout } from "@/components/shared/FormLayout";
import { InbreedingInfoModal } from "@/features/pedigree-editor/modals/InbreedingInfoModal";
import { ShortcutTester } from "@/features/pedigree-editor/toolbar/groups/help/ShortcutTester";
import type { ShortcutRow } from "@/features/pedigree-editor/toolbar/groups/help/help-content";
import { usePedigreeKeyboard } from "@/hooks/use-pedigree-keyboard";
import { safeGetItem, safeRemoveItem } from "@/lib/safe-local-storage";

describe("Share recipient key validation & expiry formatting", () => {
  const validKeyA = bytesToBase64url(new Uint8Array(32).fill(7));
  const validKeyB = bytesToBase64url(new Uint8Array(32).fill(11));

  it("allows blank keys for open links and accepts valid 32-byte Ed25519 keys", () => {
    expect(validateRecipientPublicKey("", validKeyA)).toEqual({ ok: true, key: "" });
    expect(validateRecipientPublicKey(`  ${validKeyB}  `, validKeyA)).toEqual({ ok: true, key: validKeyB });
  });

  it("rejects anonymous literal, own sharing key, and malformed keys", () => {
    expect(validateRecipientPublicKey("anonymous", validKeyA).ok).toBe(false);
    expect(validateRecipientPublicKey(validKeyA, validKeyA).ok).toBe(false);
    expect(validateRecipientPublicKey("not-a-valid-key", validKeyA).ok).toBe(false);
  });

  it("formats remaining expiry dynamically instead of hardcoding 7 days", () => {
    const inTwoDays = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 - 10_000).toISOString();
    expect(formatRemainingExpiry(inTwoDays)).toMatch(/^Expires in 2 days/);

    const expired = new Date(Date.now() - 60_000).toISOString();
    expect(formatRemainingExpiry(expired)).toMatch(/^Expired /);
  });
});

describe("Help Center ShortcutTester keyboard accessibility", () => {
  function TesterHarness() {
    const [testKey, setTestKey] = useState("");
    const [match, setMatch] = useState<ShortcutRow | null>(null);
    return (
      <ShortcutTester
        testKey={testKey}
        matchedAction={match}
        onResult={(k, m) => {
          setTestKey(k);
          setMatch(m);
        }}
        onClear={() => {
          setTestKey("");
          setMatch(null);
        }}
      />
    );
  }

  it("never traps Tab, clears on first Escape, bubbles second Escape, and matches accurate shortcuts", () => {
    render(<TesterHarness />);
    const input = screen.getByLabelText("Shortcut tester");

    // Tab must not be preventDefault'd
    expect(fireEvent.keyDown(input, { key: "Tab" })).toBe(true);

    // L maps to Auto-layout (not Ctrl+L)
    fireEvent.keyDown(input, { key: "l" });
    expect(screen.getByText(/Auto-layout/i)).toBeInTheDocument();

    // Ctrl+F maps to Search
    fireEvent.keyDown(input, { key: "f", ctrlKey: true });
    expect(screen.getByText(/Search/i)).toBeInTheDocument();

    // Ctrl+Shift+Z maps to Redo
    fireEvent.keyDown(input, { key: "z", ctrlKey: true, shiftKey: true });
    expect(screen.getByText(/Redo/i)).toBeInTheDocument();

    // First Escape clears testKey and calls preventDefault() (fireEvent returns false)
    expect(fireEvent.keyDown(input, { key: "Escape" })).toBe(false);
    expect((input as HTMLInputElement).value).toBe("");

    // Second Escape when empty must not be preventDefault'd so Dialog can close
    expect(fireEvent.keyDown(input, { key: "Escape" })).toBe(true);
  });
});

describe("Shared & clinical modal UX regressions", () => {
  beforeEach(() => {
    safeRemoveItem("ppro_feature_tour_seen");
  });

  it("renders InbreedingInfoModal with proper semantics and zero raw Markdown asterisks", () => {
    render(<InbreedingInfoModal open onOpenChange={vi.fn()} />);

    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).not.toContain("**");
    expect(dialog.textContent).not.toContain("*The American Naturalist*");
    expect(dialog.textContent).not.toContain("*Journal of Genetic Counseling*");
    expect(screen.getAllByRole("heading", { level: 3 }).length).toBeGreaterThanOrEqual(3);
  });

  it("renders AutoLockModal as an alertdialog and unlocks on Resume session", () => {
    const onUnlock = vi.fn();
    render(<AutoLockModal isOpen onUnlock={onUnlock} />);

    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Resume session/i }));
    expect(onUnlock).toHaveBeenCalledTimes(1);
  });

  it("persists ppro_feature_tour_seen when FeatureTourModal is dismissed via Escape or Skip", () => {
    const onClose = vi.fn();
    render(<FeatureTourModal open onClose={onClose} />);

    expect(screen.getByRole("button", { name: "Skip" })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(safeGetItem("ppro_feature_tour_seen")).toBe("true");
  });

  it("provides a Cancel action in FormLayout and resets form values on close", () => {
    function FormHarness() {
      const [open, setOpen] = useState(true);
      const form = useForm({ defaultValues: { name: "" } });
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Reopen
          </button>
          <FormLayout
            open={open}
            onOpenChange={setOpen}
            title="Test form"
            submitLabel="Save"
            form={form}
            onSubmit={vi.fn()}
          >
            <input aria-label="Name" {...form.register("name")} />
          </FormLayout>
        </>
      );
    }

    render(<FormHarness />);
    const input = screen.getByLabelText("Name") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Dirty draft" } });
    expect(input.value).toBe("Dirty draft");

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Reopen" }));

    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("");
  });

  it("blocks canvas hotkeys when an idle data-state=closed trigger is focused inside an open dialog, but allows them during dialog close transition", () => {
    const addNode = vi.fn();
    const deleteSelected = vi.fn();

    function KeyboardHarness({ dialogState }: { dialogState: "open" | "closed" }) {
      const spaceHeldRef = useRef(false);
      const searchInputRef = useRef<HTMLInputElement | null>(null);
      usePedigreeKeyboard({
        deleteSelected,
        deleteAnnotation: null,
        selectedAnnotationId: null,
        addNode,
        addContextNode: vi.fn(),
        undo: vi.fn(),
        redo: vi.fn(),
        navigateArrow: vi.fn(),
        showSearch: false,
        fitToScreen: vi.fn(),
        runAutoLayout: vi.fn(),
        setShowSearch: vi.fn(),
        setSearchQuery: vi.fn(),
        setSelectedIds: vi.fn(),
        setLinkMode: vi.fn(),
        setLinkSource: vi.fn(),
        setSelectedAnnotationId: vi.fn(),
        setViewBox: vi.fn(),
        spaceHeldRef,
        setSpaceHeld: vi.fn(),
        searchInputRef,
        twinSelectMode: false,
        setTwinSelectMode: vi.fn(),
        clearTwinCandidates: vi.fn(),
        updateSelectedNode: vi.fn(),
        selectedNode: null,
        selectedIds: new Set(),
        canvasNodes: [],
        createCoupleAndChild: vi.fn(),
        createCoupleEdge: vi.fn(),
        createConsanguinityEdge: vi.fn(),
        W: 1400,
        H: 900,
      });

      return (
        <div role="dialog" data-state={dialogState}>
          <button type="button" data-state="closed">
            Idle Radix Select Trigger
          </button>
        </div>
      );
    }

    const { rerender } = render(<KeyboardHarness dialogState="open" />);
    const trigger = screen.getByRole("button", { name: "Idle Radix Select Trigger" });
    trigger.focus();

    // Focused Radix trigger with data-state="closed" inside an OPEN dialog must still block hotkeys
    fireEvent.keyDown(window, { key: "m", code: "KeyM" });
    fireEvent.keyDown(window, { key: "Delete", code: "Delete" });
    expect(addNode).not.toHaveBeenCalled();
    expect(deleteSelected).not.toHaveBeenCalled();

    // Once the dialog itself enters data-state="closed", immediate hotkeys are allowed
    rerender(<KeyboardHarness dialogState="closed" />);
    fireEvent.keyDown(window, { key: "m", code: "KeyM" });
    expect(addNode).toHaveBeenCalledWith("male");
  });
});
