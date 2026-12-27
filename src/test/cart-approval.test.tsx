import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const place = vi.fn(async () => ({ ok: true, data: { id: "o1" } }));

vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({ data: { default_budget: 50 } }) }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@/lib/twiggy.functions", () => ({ getMyProfile: vi.fn() }));
vi.mock("@/hooks/use-cart", () => ({
  useCart: () => ({
    cart: {
      data: {
        items: [{ dish_id: "d", dish_name: "Dosa", quantity: 1, unit_price: 100 }],
        subtotal: 100,
        delivery_fee: 20,
        platform_fee: 5,
        total: 125,
      },
    },
    updateItem: { isPending: false, mutate: vi.fn() },
    previewOrder: {
      isPending: false,
      mutateAsync: async () => ({
        ok: true,
        data: { confirmation_id: "c", total: 125, warnings: [], needs_budget_approval: true },
      }),
    },
    placeOrder: { isPending: false, mutateAsync: place },
  }),
}));

import { CartPanel } from "@/components/cart-panel";

describe("cart approval for an over-budget order", () => {
  it("keeps Confirm disabled until the box is ticked", async () => {
    render(<CartPanel />);
    fireEvent.click(screen.getByText("Preview Order"));
    const confirm = await screen.findByRole("button", { name: /Confirm & Place Order/ });
    expect(confirm).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox"));
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    expect(place).toHaveBeenCalledWith({ confirmationId: "c", approveOverBudget: true });
  });
});
