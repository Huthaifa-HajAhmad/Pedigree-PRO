import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import axe from "axe-core";
import Onboarding from "@/components/Onboarding";

vi.mock("@workspace/api-client-react", () => ({
  useCreateProfile: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false, isError: false }),
}));

function goToProfileForm() {
  fireEvent.click(screen.getByRole("button", { name: /set up profile/i }));
}

describe("Onboarding profile form labels", () => {
  it("links the display name label to its text field", () => {
    render(<Onboarding />);
    goToProfileForm();
    expect(screen.getByLabelText("Display Name").tagName).toBe("INPUT");
  });

  it("links the role label to its dropdown", () => {
    render(<Onboarding />);
    goToProfileForm();
    expect((screen.getByLabelText("Role / Specialty") as HTMLSelectElement).tagName).toBe("SELECT");
  });

  it("links the custom specialty label once Other is chosen", () => {
    render(<Onboarding />);
    goToProfileForm();
    fireEvent.change(screen.getByLabelText("Role / Specialty"), { target: { value: "Other Specialist" } });
    expect(screen.getByLabelText("Custom Specialty / Role").tagName).toBe("INPUT");
  });

  it("has no axe violations on the profile form", async () => {
    const { container } = render(<Onboarding />);
    goToProfileForm();
    const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
    expect(results.violations).toEqual([]);
  });
});
