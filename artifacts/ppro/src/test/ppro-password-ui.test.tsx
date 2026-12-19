import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ImportDialog } from "@/components/ImportDialog";
import { ProtectFileDialog } from "@/components/shared/ProtectFileDialog";
import { protectPpro } from "@/lib/ppro-password";

const password = "four quiet green rivers";

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("choosing a password for a .ppro file", () => {
  const save = () => fireEvent.click(screen.getByRole("button", { name: "Save file" }));

  it("saves only when the password is long enough and typed twice the same way", () => {
    const onSave = vi.fn();
    render(<ProtectFileDialog open onOpenChange={() => undefined} onSave={onSave} />);

    type("Password", "short");
    type("Repeat the password", "short");
    save();
    expect(screen.getByRole("alert")).toHaveTextContent(/at least 12 characters/);

    type("Password", password);
    type("Repeat the password", `${password}!`);
    save();
    expect(screen.getByRole("alert")).toHaveTextContent(/not the same/);
    expect(onSave).not.toHaveBeenCalled();

    type("Repeat the password", password);
    save();
    expect(onSave).toHaveBeenCalledWith(password);
  });
});

describe("importing a password-protected .ppro file", () => {
  it("asks for the password, explains a wrong one, then shows the pedigree", async () => {
    const plain = JSON.stringify({
      format_version: "1.0",
      export_type: "pedigree",
      exported_at: "2026-12-19T00:00:00Z",
      exported_by_key: "k",
      pedigree: {
        title: "Haddad family",
        canvas_data: { nodes: [], edges: [], annotations: [] },
        creator_key: "k",
      },
      versions: [],
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ImportDialog>
          <button type="button">Import</button>
        </ImportDialog>
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Import" }));
    const file = new File([await protectPpro(plain, password)], "file.ppro");
    fireEvent.change(screen.getByTestId("file-input"), { target: { files: [file] } });

    expect(await screen.findByLabelText("Password")).toBeInTheDocument();
    type("Password", "wrong password here");
    fireEvent.click(screen.getByRole("button", { name: "Unlock" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/password does not open this file/);

    type("Password", password);
    fireEvent.click(screen.getByRole("button", { name: "Unlock" }));
    await waitFor(() => expect(screen.getByDisplayValue("Haddad family")).toBeInTheDocument());
  });
});
