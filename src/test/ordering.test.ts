import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb, DISH, seed, USER } from "./fake-db";

const holder = vi.hoisted(() => ({
  db: null as unknown,
  replies: [] as { name: string; args: () => object }[][],
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  get supabaseAdmin() {
    return holder.db;
  },
}));

// The "model": each call plays the next scripted set of tool calls.
vi.mock("@lovable.dev/ai-gateway", () => ({
  GatewayError: class extends Error {},
  PaymentRequiredError: class extends Error {},
  RateLimitError: class extends Error {},
  streamResponse: async () => {
    const calls = holder.replies.shift() ?? [];
    return (async function* () {
      for (const [i, c] of calls.entries())
        yield {
          type: "response.output_item.done",
          item: {
            type: "function_call",
            call_id: `c${i}`,
            name: c.name,
            arguments: JSON.stringify(c.args()),
          },
        };
    })();
  },
}));

import { runGenie } from "@/lib/twiggy/agent.server";
import * as svc from "@/lib/twiggy/service.server";

const db = createFakeDb();
holder.db = db;

const orders = () => db.tables["orders"] ?? [];
const token = () => db.tables["order_confirmations"]?.at(-1)?.["token"] as string;
const preview = { name: "preview_order", args: () => ({}) };
const place = { name: "place_order", args: () => ({ confirmation_id: token() }) };

let conversation: string | null = null;

async function chat(message: string, ...replies: (typeof preview)[][]) {
  holder.replies = replies;
  const chunks = [];
  for await (const c of runGenie(USER, message, conversation)) {
    if (c.type === "thinking") conversation = c.conversation_id;
    chunks.push(c);
  }
  return chunks;
}

beforeEach(async () => {
  conversation = null;
  seed(db);
  await svc.addToCart(USER, DISH, 1);
});

describe("chat cannot place an order without the person's yes", () => {
  it("blocks preview and place in the same turn, even if the message says yes", async () => {
    const chunks = await chat("yes, place the order", [preview], [place]);
    expect(orders()).toHaveLength(0);
    expect(chunks).toContainEqual(expect.objectContaining({ tool: "place_order", success: false }));
  });

  it("blocks placing when the next message is not a confirmation", async () => {
    await chat("order it", [preview]);
    await chat("no, don't place the order", [place]);
    await chat("what is the delivery time?", [place]);
    expect(orders()).toHaveLength(0);
  });

  it("ignores a yes that does not directly follow the preview", async () => {
    await chat("preview my order", [preview]);
    await chat("do you have any desserts?");
    await chat("yes", [place]);
    expect(orders()).toHaveLength(0);
  });

  it("places the order after a clear yes to an earlier preview", async () => {
    await chat("preview my order", [preview]);
    await chat("Confirm order!", [place]);
    expect(orders()).toHaveLength(1);
  });
});

describe("over budget needs its own approval", () => {
  beforeEach(async () => {
    seed(db, 50);
    await svc.addToCart(USER, DISH, 1);
  });

  it("is refused by the server without approval and accepted with it", async () => {
    const p = await svc.createConfirmation(USER);
    expect(p.needs_budget_approval).toBe(true);
    await expect(svc.placeOrder(USER, p.confirmation_id)).rejects.toThrow(
      /exceeds your configured budget/,
    );
    await svc.placeOrder(USER, p.confirmation_id, { overBudgetApproved: true });
    expect(orders()).toHaveLength(1);
  });

  it("is not satisfied in chat by a plain yes", async () => {
    await chat("preview", [preview]);
    await chat("yes", [place]);
    expect(orders()).toHaveLength(0);
    await chat("confirm over budget", [place]);
    expect(orders()).toHaveLength(1);
  });
});

describe("the current menu is rechecked", () => {
  const dish = () => db.tables["dishes"]![0]!;
  it.each([
    [{ is_available: false }, /unavailable/],
    [{ price: 130 }, /price of Dosa has changed/],
    [{ allergens: ["peanuts"] }, /allergen/],
    [{ is_veg: false }, /non-vegetarian/],
  ])("refuses to place when the dish changes to %o after the preview", async (change, message) => {
    const p = await svc.createConfirmation(USER);
    Object.assign(dish(), change);
    await expect(svc.placeOrder(USER, p.confirmation_id)).rejects.toThrow(message);
    await expect(svc.createConfirmation(USER)).rejects.toThrow(message);
    expect(orders()).toHaveLength(0);
  });
});

describe("dish data is validated", () => {
  const dish = () => db.tables["dishes"]![0]!;

  it.each([0, -5, "abc", null])("refuses to add a dish priced %j", async (price) => {
    await svc.clearCart(USER);
    dish()["price"] = price;
    await expect(svc.addToCart(USER, DISH, 1)).rejects.toThrow(/valid price/);
  });

  it("refuses to raise the quantity of a dish that became unavailable", async () => {
    dish()["is_available"] = false;
    await expect(svc.updateCartItem(USER, DISH, 2)).rejects.toThrow(/unavailable/);
  });

  it("refuses a dish that moved to another restaurant", async () => {
    dish()["restaurant_id"] = "99999999-9999-4999-8999-999999999999";
    await expect(svc.createConfirmation(USER)).rejects.toThrow(/no longer belongs/);
  });
});
