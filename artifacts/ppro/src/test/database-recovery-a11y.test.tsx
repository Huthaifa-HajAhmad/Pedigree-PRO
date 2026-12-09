import { fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { describe, it, expect, vi } from "vitest";
import { DatabaseRecoveryScreen } from "@/components/recovery/DatabaseRecoveryScreen";

async function expectNoViolations(container: HTMLElement) {
  const results = await axe.run(container);
  expect(results.violations).toEqual([]);
}

describe("DatabaseRecoveryScreen a11y", () => {
  it("has no violations with the three actions shown", async () => {
    const { container } = render(<DatabaseRecoveryScreen onReload={vi.fn()} />);
    await expectNoViolations(container);
  });

  it("has no violations with the restore form open", async () => {
    const { container } = render(<DatabaseRecoveryScreen onReload={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Restore from a backup" }));
    await expectNoViolations(container);
  });
});
