import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProfilesPage from "@/pages/profiles";
import { toast } from "@/hooks/use-toast";

vi.mock("@/hooks/use-toast", () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));

const PROFILE = {
  id: "profile-1",
  display_name: "Dr Test",
  role_label: "Clinical Geneticist",
  public_key: "pk-abc",
  created_at: "2026-01-01T00:00:00Z",
};

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useListProfiles: () => ({ data: [PROFILE], isLoading: false }),
  useCreateProfile: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateProfile: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteProfile: () => ({
    mutate: (_id: string, options?: { onError?: (e: Error) => void }) => options?.onError?.(new Error("disk locked")),
    isPending: false,
  }),
}));

describe("Profiles page", () => {
  beforeEach(() => {
    vi.mocked(toast).mockClear();
  });

  it("keeps the delete dialog open and shows an error when deletion fails", () => {
    render(<ProfilesPage />);

    fireEvent.click(screen.getByRole("button", { name: "Delete Profile" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, Delete Profile" }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive" }));
  });

  it("associates each field label with its input while editing", () => {
    render(<ProfilesPage />);

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));

    expect(screen.getByLabelText("Display Name")).toHaveValue("Dr Test");
    expect(screen.getByLabelText("Role")).toHaveValue("Clinical Geneticist");
  });
});
