import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { EditableSelect } from "@/components/shared/EditableSelect";

beforeAll(() => {
	vi.stubGlobal(
		"ResizeObserver",
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		},
	);
	Element.prototype.scrollIntoView = vi.fn();
});

function addOption(typed: string) {
	const onAdd = vi.fn();
	const onChange = vi.fn();
	render(
		<EditableSelect
			options={["Duster II", "DUSTER III"]}
			value=""
			onChange={onChange}
			onAdd={onAdd}
			onRemove={vi.fn()}
		/>,
	);
	fireEvent.click(screen.getByRole("combobox"));
	const input = screen.getByPlaceholderText("Add new...");
	fireEvent.change(input, { target: { value: typed } });
	fireEvent.keyDown(input, { key: "Enter" });
	return { onAdd, onChange };
}

describe("EditableSelect adding an option", () => {
	it("selects the existing option when only the casing differs", () => {
		const { onAdd, onChange } = addOption("Duster III");
		expect(onChange).toHaveBeenCalledWith("DUSTER III");
		expect(onAdd).not.toHaveBeenCalled();
	});

	it("still adds a genuinely new option as typed", () => {
		const { onAdd, onChange } = addOption(" BOREAL ");
		expect(onAdd).toHaveBeenCalledWith("BOREAL");
		expect(onChange).toHaveBeenCalledWith("BOREAL");
	});

	it("ignores a whitespace-only entry", () => {
		const { onAdd, onChange } = addOption("   ");
		expect(onAdd).not.toHaveBeenCalled();
		expect(onChange).not.toHaveBeenCalled();
	});
});
