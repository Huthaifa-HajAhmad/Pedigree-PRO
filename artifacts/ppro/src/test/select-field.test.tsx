import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { SelectField } from "@/components/ui/select-field";

const OPTIONS = [
  { value: "", label: "No patient" },
  { value: "7", label: "Example, Ada" },
];

function renderField(value: string) {
  const onValueChange = vi.fn();
  render(
    <>
      <label htmlFor="patient">Link to patient</label>
      <SelectField id="patient" value={value} onValueChange={onValueChange} options={OPTIONS} />
    </>,
  );
  return { onValueChange, trigger: screen.getByRole("combobox", { name: "Link to patient" }) };
}

async function choose(trigger: HTMLElement, name: string) {
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  fireEvent.click(await screen.findByRole("option", { name }));
}

describe("SelectField", () => {
  beforeAll(() => {
    // jsdom does not have this browser function, and the list calls it when it opens.
    Element.prototype.scrollIntoView = vi.fn();
  });

  it("shows the label of the empty option when nothing is chosen", () => {
    expect(renderField("").trigger).toHaveTextContent("No patient");
  });

  it("reports the chosen value", async () => {
    const { trigger, onValueChange } = renderField("");
    await choose(trigger, "Example, Ada");
    expect(onValueChange).toHaveBeenCalledWith("7");
  });

  it("reports an empty string when the choice is cleared", async () => {
    const { trigger, onValueChange } = renderField("7");
    await choose(trigger, "No patient");
    expect(onValueChange).toHaveBeenCalledWith("");
  });
});
