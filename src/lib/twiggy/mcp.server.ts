// Remote MCP server (Streamable HTTP, stateless). Its tools are the same ones
// Genie uses, so every ordering rule applies to outside AI apps too.
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { ZodError } from "zod";
import { runTool, TOOLS } from "./agent.server";
import { enforceLimit } from "./limits.server";
import { verifyMcpToken } from "./mcp-token.server";
import * as svc from "./service.server";

const READ_ONLY = new Set([
  "search_restaurants",
  "get_menu",
  "view_cart",
  "track_order",
  "find_nearby_places",
]);

function createServer(userId: string): Server {
  const server = new Server(
    { name: "twiggy-genie", version: "1.0.0" },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOLS.map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.parameters as { type: "object" },
      annotations: {
        readOnlyHint: READ_ONLY.has(t.name),
        destructiveHint: t.name === "place_order" || t.name === "cancel_order",
      },
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const reply = (text: string, isError = false) => ({
      content: [{ type: "text" as const, text }],
      isError,
    });
    try {
      if (!TOOLS.some((t) => t.name === params.name)) return reply("Unknown tool.", true);
      const profile = await svc.getProfile(userId);
      const data = await runTool(params.name, params.arguments ?? {}, profile, {
        source: "mcp",
        message: "",
        shownConfirmationId: null,
      });
      return reply(JSON.stringify(data));
    } catch (e) {
      if (e instanceof svc.AppError) return reply(e.message, true);
      if (e instanceof ZodError) return reply("Invalid arguments for this tool.", true);
      console.error(`[mcp] ${params.name} failed`, e);
      return reply("The tool failed unexpectedly.", true);
    }
  });
  return server;
}

const refuse = (status: number, message: string) =>
  Response.json(
    { jsonrpc: "2.0", error: { code: -32000, message }, id: null },
    { status, headers: status === 401 ? { "WWW-Authenticate": "Bearer" } : {} },
  );

export async function handleMcp(request: Request): Promise<Response> {
  const header = request.headers.get("authorization") ?? "";
  const userId = header.startsWith("Bearer ") ? await verifyMcpToken(header.slice(7).trim()) : null;
  if (!userId) return refuse(401, "Missing, invalid or expired token.");
  // Stateless server: there is no session to stream from or to end.
  if (request.method !== "POST") return refuse(405, "Use POST.");
  try {
    await enforceLimit(userId, "mcp");
  } catch (e) {
    if (e instanceof svc.AppError) return refuse(e.status, e.message);
    throw e;
  }
  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
  await createServer(userId).connect(transport);
  return transport.handleRequest(request);
}
