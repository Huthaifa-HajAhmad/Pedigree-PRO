import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Onboarding from "@/components/Onboarding";
import { EmptyCanvasLaunchpad } from "@/features/pedigree-editor/overlay/EmptyCanvasLaunchpad";
import { GESTURE_MS, TrackpadGuide } from "@/features/pedigree-editor/overlay/launchpad/TrackpadGuide";
import { usePedigreeKeyboard, type UsePedigreeKeyboardParams } from "@/hooks/use-pedigree-keyboard";

type MutateOptions = { onSuccess?: (data: { public_key: string }) => void; onError?: (err: unknown) => void };

const mutation = {
  isPending: false,
  mutate: vi.fn<(input: { display_name: string; role_label: string }, opts?: MutateOptions) => void>(),
};

vi.mock("@workspace/api-client-react", () => ({
  useCreateProfile: () => mutation,
}));

const PUBLIC_KEY = "ed25519_9f8e7d6c5b4a39281706f5e4d3c2b1a0";

beforeEach(() => {
  // jsdom has no scrolling, and the Role list scrolls to the chosen entry.
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  mutation.isPending = false;
  mutation.mutate.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function createProfileSuccessfully(
  onComplete = vi.fn(),
  onCreated = vi.fn(),
  runtime: "browser" | "desktop" = "browser",
) {
  mutation.mutate.mockImplementation((_input, opts) => opts?.onSuccess?.({ public_key: PUBLIC_KEY }));
  render(<Onboarding onComplete={onComplete} onCreated={onCreated} runtime={runtime} />);
  fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Dr. Lina Haddad" } });
  fireEvent.click(screen.getByRole("button", { name: "Create profile" }));
  return { onComplete, onCreated };
}

/** Opens the Role list the way a keyboard user does and picks an entry. */
async function chooseRole(name: string) {
  fireEvent.keyDown(screen.getByLabelText("Role"), { key: "ArrowDown" });
  fireEvent.click(await screen.findByRole("option", { name }));
}

describe("First-run profile setup", () => {
  it("links every field to a visible label and submits with Enter", () => {
    render(<Onboarding onComplete={vi.fn()} runtime="browser" />);

    const name = screen.getByLabelText("Your name");
    expect(screen.getByLabelText("Role")).toBeInTheDocument();

    fireEvent.change(name, { target: { value: "  Dr. Lina Haddad " } });
    fireEvent.submit(name.closest("form")!);

    expect(mutation.mutate).toHaveBeenCalledTimes(1);
    expect(mutation.mutate.mock.calls[0]![0]).toEqual({
      display_name: "Dr. Lina Haddad",
      role_label: "Clinical Geneticist",
    });
  });

  it("previews the signature live while typing", async () => {
    render(<Onboarding onComplete={vi.fn()} runtime="browser" />);
    expect(screen.getByTestId("signature-preview")).toHaveTextContent("Your name");

    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Dr. Omar Saleh" } });
    await chooseRole("Genetic Counselor");

    const preview = screen.getByTestId("signature-preview");
    expect(preview).toHaveTextContent("Dr. Omar Saleh");
    expect(preview).toHaveTextContent("Genetic Counselor");
  });

  it("requires a custom role when Other is chosen and returns focus to Role when leaving it", async () => {
    render(<Onboarding onComplete={vi.fn()} runtime="browser" />);
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Dr. A" } });
    const role = screen.getByLabelText("Role");
    await chooseRole("Other…");

    const submit = screen.getByRole("button", { name: "Create profile" });
    expect(submit).toBeDisabled();

    const specialty = screen.getByLabelText("Your specialty");
    await waitFor(() => expect(specialty).toHaveFocus());
    fireEvent.change(specialty, { target: { value: "Cardiologist" } });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    expect(mutation.mutate.mock.calls[0]![0].role_label).toBe("Cardiologist");

    await chooseRole("Pediatrician");
    expect(screen.queryByLabelText("Your specialty")).not.toBeInTheDocument();
    await waitFor(() => expect(role).toHaveFocus());
  });

  it("disables the form and reports progress while the key is being created", () => {
    mutation.isPending = true;
    render(<Onboarding onComplete={vi.fn()} runtime="browser" />);

    expect(screen.getByLabelText("Your name")).toBeDisabled();
    expect(screen.getByLabelText("Role")).toBeDisabled();
    expect(screen.getByRole("button", { name: /Creating your key/ })).toBeDisabled();
  });

  it("keeps the typed details and explains the failure when creation fails", async () => {
    mutation.mutate.mockImplementation((_input, opts) => opts?.onError?.(new Error("boom")));
    const onCreated = vi.fn();
    render(<Onboarding onComplete={vi.fn()} onCreated={onCreated} runtime="browser" />);

    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Dr. Lina Haddad" } });
    fireEvent.click(screen.getByRole("button", { name: "Create profile" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn.t create your profile/i);
    expect(screen.getByLabelText("Your name")).toHaveValue("Dr. Lina Haddad");
    expect(onCreated).not.toHaveBeenCalled();
  });

  it("stays on a confirmation until the clinician opens the workspace, and announces it by focusing the heading", async () => {
    const { onComplete, onCreated } = createProfileSuccessfully();

    const heading = await screen.findByRole("heading", { name: /You.re set up, Dr\. Lina Haddad/ });
    expect(heading).toHaveFocus();
    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("key-fingerprint")).toHaveTextContent("ed2551");
    expect(screen.getByText(/clearing this site.s data erases it/i)).toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Open workspace" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("describes desktop storage instead of the browser warning on the desktop app", async () => {
    createProfileSuccessfully(vi.fn(), vi.fn(), "desktop");

    await waitFor(() => expect(screen.getByText(/encrypted database on this computer/i)).toBeInTheDocument());
    expect(screen.queryByText(/clearing this site.s data/i)).not.toBeInTheDocument();
  });

  it("copies the full sharing key and confirms it", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    createProfileSuccessfully();

    fireEvent.click(await screen.findByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenCalledWith(PUBLIC_KEY);
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("reveals the full key for manual copying when the clipboard is blocked", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    createProfileSuccessfully();

    fireEvent.click(await screen.findByRole("button", { name: "Copy" }));
    expect(await screen.findByText(/couldn.t copy automatically/i)).toBeInTheDocument();
    expect(screen.getByTestId("full-public-key")).toHaveTextContent(PUBLIC_KEY);
  });

  it("can show the full key on demand", async () => {
    createProfileSuccessfully();
    expect(screen.queryByTestId("full-public-key")).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Show full key" }));
    expect(screen.getByTestId("full-public-key")).toHaveTextContent(PUBLIC_KEY);
  });

  it("only makes claims that hold when sharing uses the relay", () => {
    render(<Onboarding onComplete={vi.fn()} runtime="browser" />);
    expect(screen.queryByText(/no server/i)).not.toBeInTheDocument();
    expect(screen.getByText(/nothing leaves it unless you share/i)).toBeInTheDocument();
  });
});

describe("Empty canvas launchpad", () => {
  const baseProps = () => ({
    onStartInterview: vi.fn(),
    onOpenTemplates: vi.fn(),
    updateCanvas: vi.fn(),
    runAutoLayout: vi.fn(),
  });

  it("is a non-modal region whose primary action starts the family interview", () => {
    const props = baseProps();
    render(<EmptyCanvasLaunchpad {...props} />);

    expect(screen.getByRole("region", { name: "Start this pedigree" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("button-start-family-interview"));
    expect(props.onStartInterview).toHaveBeenCalledTimes(1);
  });

  it("opens the template library and the quick-build wizard", () => {
    const props = baseProps();
    render(<EmptyCanvasLaunchpad {...props} />);

    fireEvent.click(screen.getByRole("button", { name: /Start from a template/ }));
    expect(props.onOpenTemplates).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Quick-build/ }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("opens the Help Center directly on the Shortcuts tab", () => {
    render(<EmptyCanvasLaunchpad {...baseProps()} />);
    fireEvent.click(screen.getByRole("button", { name: "All shortcuts" }));

    const help = screen.getByRole("dialog", { name: "Help Center" });
    expect(help).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Shortcuts" })).toHaveAttribute("aria-current", "page");
  });

  it("returns keyboard focus to the canvas when it disappears with focus stranded on the page", async () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("data-pedigree-canvas", "");
    document.body.appendChild(svg);
    const { unmount } = render(<EmptyCanvasLaunchpad {...baseProps()} />);

    (document.activeElement as HTMLElement | null)?.blur();
    unmount();
    await waitFor(() => expect(document.activeElement).toBe(svg));

    svg.dispatchEvent(new FocusEvent("blur"));
    expect(svg.hasAttribute("tabindex")).toBe(false);
    svg.remove();
  });

  it("advertises exactly the shortcuts the canvas keyboard handler performs", () => {
    render(<EmptyCanvasLaunchpad {...baseProps()} />);
    const advertised = Array.from(screen.getByTestId("launchpad-keys").querySelectorAll("kbd")).map(
      (k) => k.textContent,
    );
    expect(advertised).toEqual(["M", "F", "U", "R", "B", "C"]);

    const addNode = vi.fn();
    const addContextNode = vi.fn();
    renderKeyboard({ addNode, addContextNode });
    for (const key of advertised) {
      fireEvent.keyDown(window, { key: key!.toLowerCase(), code: `Key${key}` });
    }
    expect(addNode.mock.calls.map((c) => c[0])).toEqual(["male", "female", "unknown"]);
    expect(addContextNode.mock.calls.map((c) => c[0])).toEqual(["partner", "sibling", "child"]);
  });
});

describe("Trackpad gestures on the empty canvas", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const pressed = () =>
    within(screen.getByRole("group", { name: "Trackpad gestures" }))
      .getAllByRole("button")
      .findIndex((b) => b.getAttribute("aria-pressed") === "true");
  const shown = () => screen.getByTestId("trackpad-drawing").getAttribute("data-gesture");

  it("shows each gesture in turn until the clinician picks one", () => {
    vi.useFakeTimers();
    render(<TrackpadGuide />);
    expect(shown()).toBe("pan");
    act(() => vi.advanceTimersByTime(GESTURE_MS));
    expect(shown()).toBe("zoom");

    fireEvent.click(screen.getByRole("button", { name: /Click and drag/ }));
    expect(shown()).toBe("select");
    expect(pressed()).toBe(2);
    act(() => vi.advanceTimersByTime(GESTURE_MS * 3));
    expect(shown()).toBe("select");

    // Pressing it again goes back to showing them all
    fireEvent.click(screen.getByRole("button", { name: /Click and drag/ }));
    act(() => vi.advanceTimersByTime(GESTURE_MS));
    expect(shown()).toBe("menu");
  });

  it("does not change by itself when the clinician prefers less motion", () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("reduce"),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(<TrackpadGuide />);
    act(() => vi.advanceTimersByTime(GESTURE_MS * 3));
    expect(shown()).toBe("pan");
  });
});

describe("Space on keyboard-focused controls", () => {
  it("lets a keyboard-focused button activate with Space instead of starting a canvas pan", () => {
    const setSpaceHeld = vi.fn();
    renderKeyboard({ setSpaceHeld });
    const button = screen.getByRole("button", { name: "Probe" });
    button.focus();
    const original = button.matches.bind(button);
    vi.spyOn(button, "matches").mockImplementation((sel: string) => sel === ":focus-visible" || original(sel));

    const notPrevented = fireEvent.keyDown(window, { key: " ", code: "Space" });
    expect(notPrevented).toBe(true);
    expect(setSpaceHeld).not.toHaveBeenCalled();
  });

  it("keeps Space-to-pan when a button only has mouse focus", () => {
    const setSpaceHeld = vi.fn();
    renderKeyboard({ setSpaceHeld });
    const button = screen.getByRole("button", { name: "Probe" });
    button.focus();
    const original = button.matches.bind(button);
    vi.spyOn(button, "matches").mockImplementation((sel: string) => sel !== ":focus-visible" && original(sel));

    fireEvent.keyDown(window, { key: " ", code: "Space" });
    expect(setSpaceHeld).toHaveBeenCalledWith(true);
  });
});

function renderKeyboard(
  overrides: Partial<Pick<UsePedigreeKeyboardParams, "addNode" | "addContextNode" | "setSpaceHeld">>,
) {
  function Harness() {
    const spaceHeldRef = useRef(false);
    const searchInputRef = useRef<HTMLInputElement | null>(null);
    usePedigreeKeyboard({
      deleteSelected: vi.fn(),
      deleteAnnotation: null,
      selectedAnnotationId: null,
      addNode: overrides.addNode ?? vi.fn(),
      addContextNode: overrides.addContextNode ?? vi.fn(),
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
      setSpaceHeld: overrides.setSpaceHeld ?? vi.fn(),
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
      <button type="button" onClick={vi.fn()}>
        Probe
      </button>
    );
  }
  act(() => {
    render(<Harness />);
  });
}
