import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import MobileOrderPage from "@/app/mobile-order/page";

vi.mock("@/hooks/queries/useAppSettingsQuery", () => ({
	useAppSettingsQuery: () => ({
		data: {
			models: ["DUSTER III"],
			repairSystems: ["cash"],
			requesters: [],
		},
	}),
}));

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("MobileOrderPage custom options", () => {
	it("submits the existing option when only the casing differs", async () => {
		const fetchMock = vi.fn().mockResolvedValue({ ok: true });
		vi.stubGlobal("fetch", fetchMock);
		const { container } = render(<MobileOrderPage />);

		const select = (id: string, value: string) =>
			fireEvent.change(container.querySelector(`#${id}`) as Element, {
				target: { value },
			});
		select("company", "Renault");
		select("model", "__custom__");
		select("repairSystem", "__custom__");
		fireEvent.change(screen.getByPlaceholderText("Enter model name"), {
			target: { value: "Duster III" },
		});
		fireEvent.change(screen.getByPlaceholderText("Enter repair system"), {
			target: { value: "Cash" },
		});
		fireEvent.submit(container.querySelector("form") as HTMLFormElement);

		await waitFor(() => expect(fetchMock).toHaveBeenCalled());
		const body = JSON.parse(fetchMock.mock.calls[0][1].body);
		expect(body).toMatchObject({
			model: "DUSTER III",
			repairSystem: "cash",
		});
	});
});
