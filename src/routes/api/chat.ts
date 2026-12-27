import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Body = z.object({
  message: z.string().trim().min(1).max(2000),
  conversation_id: z.string().max(64).nullish(),
});

// Streams Genie's reply as server-sent events. Called only by the chat screen.
export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { userIdFromRequest } = await import("@/lib/twiggy/auth.server");
        const userId = await userIdFromRequest(request);
        if (!userId) return Response.json({ error: "Please sign in." }, { status: 401 });

        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "Invalid message." }, { status: 400 });

        const { enforceLimit } = await import("@/lib/twiggy/limits.server");
        const { AppError } = await import("@/lib/twiggy/service.server");
        try {
          await enforceLimit(userId, "chat");
        } catch (e) {
          if (e instanceof AppError)
            return Response.json({ error: e.message }, { status: e.status });
          throw e;
        }

        const { runGenie } = await import("@/lib/twiggy/agent.server");
        const encoder = new TextEncoder();
        const body = new ReadableStream<Uint8Array>({
          async start(controller) {
            const send = (data: unknown) =>
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
            try {
              for await (const chunk of runGenie(
                userId,
                parsed.data.message,
                parsed.data.conversation_id ?? null,
              )) {
                send(chunk);
              }
            } catch (e) {
              console.error("[genie] stream failed", e);
              send({ type: "error", content: "Genie ran into a problem. Please try again." });
            }
            controller.enqueue(encoder.encode("data: [DONE]\n\n"));
            controller.close();
          },
        });
        return new Response(body, {
          headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
});
