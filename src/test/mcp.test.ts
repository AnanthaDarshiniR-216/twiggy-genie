// A real MCP client talking to the real handler over HTTP on localhost.
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb, DISH, seed, USER } from "./fake-db";

const holder = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/integrations/supabase/client.server", () => ({
  get supabaseAdmin() {
    return holder.db;
  },
}));

import { resetMemoryLimits } from "@/lib/twiggy/limits.server";
import { signMcpToken, verifyMcpToken } from "@/lib/twiggy/mcp-token.server";
import { handleMcp } from "@/lib/twiggy/mcp.server";

const db = createFakeDb();
holder.db = db;
const OTHER = "44444444-4444-4444-8444-444444444444";
let http: Server;
let url: URL;

beforeAll(async () => {
  process.env["MCP_TOKEN_SECRET"] = "test-only-secret";
  http = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const out = await handleMcp(
      new Request(`http://localhost${req.url}`, {
        method: req.method!,
        headers: req.headers as Record<string, string>,
        ...(chunks.length ? { body: Buffer.concat(chunks) } : {}),
      }),
    );
    res.writeHead(out.status, Object.fromEntries(out.headers));
    res.end(Buffer.from(await out.arrayBuffer()));
  });
  await new Promise<void>((done) => http.listen(0, "127.0.0.1", done));
  url = new URL(`http://127.0.0.1:${(http.address() as AddressInfo).port}/mcp`);
});
afterAll(() => void http.close());
beforeEach(() => {
  seed(db);
  db.tables["profiles"]!.push({ ...db.tables["profiles"]![0]!, id: OTHER });
  resetMemoryLimits();
});

async function connect(userId: string) {
  const { token } = await signMcpToken(userId);
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(url, {
      requestInit: { headers: { Authorization: `Bearer ${token}` } },
    }),
  );
  return client;
}

async function call(client: Client, name: string, args: Record<string, unknown> = {}) {
  const res = await client.callTool({ name, arguments: args });
  const text = (res.content as { text: string }[])[0]!.text;
  return { isError: !!res.isError, text, data: res.isError ? null : JSON.parse(text) };
}

describe("MCP server", () => {
  it("offers all required tools", async () => {
    const names = (await (await connect(USER)).listTools()).tools.map((t) => t.name);
    for (const n of [
      "search_restaurants",
      "get_menu",
      "add_to_cart",
      "view_cart",
      "preview_order",
      "place_order",
      "track_order",
      "cancel_order",
    ])
      expect(names).toContain(n);
  });

  it("completes an order and keeps it private from another user", async () => {
    const me = await connect(USER);
    expect((await call(me, "add_to_cart", { dish_id: DISH, quantity: 2 })).isError).toBe(false);
    expect((await call(me, "view_cart")).data.cart.items).toHaveLength(1);
    const bad = await call(me, "place_order", {
      confirmation_id: "55555555-5555-4555-8555-555555555555",
    });
    expect(bad.isError).toBe(true);
    const preview = (await call(me, "preview_order")).data;
    const order = (await call(me, "place_order", { confirmation_id: preview.confirmation_id }))
      .data;
    expect((await call(me, "track_order", { order_id: order.order_id })).data.status).toBe(
      "PLACED",
    );

    const other = await connect(OTHER);
    const peek = await call(other, "track_order", { order_id: order.order_id });
    expect(peek).toMatchObject({ isError: true, text: "Access denied" });
    const cancel = await call(me, "cancel_order", { order_id: order.order_id });
    expect(cancel.data.status).toBe("CANCELLED");
  });

  it("rejects missing, forged and expired tokens", async () => {
    expect((await fetch(url, { method: "POST" })).status).toBe(401);
    const { token } = await signMcpToken(USER);
    expect(await verifyMcpToken(token.replace(USER, OTHER))).toBeNull();
    expect(await verifyMcpToken(token, Date.now() + 8 * 86_400_000)).toBeNull();
    expect(await verifyMcpToken(token)).toBe(USER);
  });
});
