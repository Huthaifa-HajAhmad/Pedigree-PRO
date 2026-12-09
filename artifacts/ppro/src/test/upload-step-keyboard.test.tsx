import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { useRef } from "react";
import { UploadStep } from "@/components/steps/UploadStep";

function Harness() {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <UploadStep
      dragOver={false}
      setDragOver={() => {}}
      fileRef={fileRef}
      handleFileInput={() => {}}
      handleDrop={() => {}}
      error={null}
    />
  );
}

describe("UploadStep dropzone keyboard access", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("exposes the dropzone as a focusable button", () => {
    render(<Harness />);
    const zone = screen.getByRole("button", { name: /drop file here or click to browse/i });
    expect(zone).toHaveAttribute("tabindex", "0");
  });

  it("opens the file picker when Enter is pressed on the dropzone", () => {
    const clickSpy = vi.spyOn(HTMLInputElement.prototype, "click");
    render(<Harness />);
    fireEvent.keyDown(screen.getByRole("button", { name: /drop file here/i }), { key: "Enter" });
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it("opens the file picker when Space is pressed on the dropzone", () => {
    const clickSpy = vi.spyOn(HTMLInputElement.prototype, "click");
    render(<Harness />);
    fireEvent.keyDown(screen.getByRole("button", { name: /drop file here/i }), { key: " " });
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it("does not describe the native format as verifying signatures on its own", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: /supported formats/i }));
    expect(screen.queryByText(/signature verification/i)).toBeNull();
    expect(screen.getByText(/recorded hash and creator signature are checked/i)).toBeInTheDocument();
  });
});
