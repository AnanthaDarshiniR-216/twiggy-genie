import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle, Loader2, Send, ShoppingCart, Sparkles, XCircle } from "lucide-react";
import { ChatCardView } from "@/components/chat-card";
import { CartPanel } from "@/components/cart-panel";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { CART_KEY, useCart } from "@/hooks/use-cart";
import { supabase } from "@/integrations/supabase/client";
import type { ChatCard, ChatChunk } from "@/lib/twiggy/agent.server";

export const Route = createFileRoute("/_authenticated/app/chat")({
  head: () => ({ meta: [{ title: "Genie Chat — Twiggy Genie" }] }),
  component: ChatPage,
});

interface ToolCall {
  tool: string;
  label: string;
  success?: boolean;
  error?: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolCalls: ToolCall[];
  streaming: boolean;
  orderId?: string;
  cards?: ChatCard[];
}

const SUGGESTED_PROMPTS = [
  "Find real restaurants near me",
  "Suggest a comforting dinner",
  "I want something spicy under ₹300",
  "Show me Jain food options with no peanuts",
  "Find restaurants with rating above 4",
  "What's in my cart?",
  "Track my latest order",
];

const WELCOME =
  'Hi! I\'m Genie 🧞 — your AI food ordering companion. Tell me what you\'re craving, and I\'ll find the perfect meal for you!\n\nTry: "I want vegetarian food under ₹300" or "Find spicy dishes near me"';

let nextId = 0;
const newId = () => `m${++nextId}`;

function ToolCallBadge({ call }: { call: ToolCall }) {
  const state =
    call.success === undefined
      ? "border-primary/20 bg-primary/10 text-primary-soft"
      : call.success
        ? "border-success/30 bg-success/10 text-success"
        : "border-destructive/30 bg-destructive/10 text-destructive";
  return (
    <div
      className={`flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-xs ${state}`}
    >
      {call.success === undefined ? (
        <Loader2 size={11} className="animate-spin" />
      ) : call.success ? (
        <CheckCircle size={11} />
      ) : (
        <XCircle size={11} />
      )}
      <span>{call.label}</span>
    </div>
  );
}

// The conversation survives page changes and refreshes, until the tab closes.
const STORE = "twiggy-chat";
interface Saved {
  userId: string;
  conversationId: string | null;
  messages: ChatMessage[];
}
function loadSaved(userId: string): Saved | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE) ?? "null") as Saved | null;
    return saved?.userId === userId ? saved : null;
  } catch {
    return null;
  }
}

function MessageBubble({
  msg,
  onPlaced,
}: {
  msg: ChatMessage;
  onPlaced: (orderId: string) => void;
}) {
  const isUser = msg.role === "user";
  return (
    <div
      className={`animate-in fade-in slide-in-from-bottom-2 mb-4 flex duration-300 ${isUser ? "justify-end" : "justify-start"}`}
    >
      {!isUser && (
        <div className="bg-brand mt-1 mr-3 flex h-7 w-7 shrink-0 items-center justify-center rounded-full">
          <Sparkles size={13} className="text-primary-foreground" />
        </div>
      )}
      <div
        className={`flex max-w-[85%] flex-col gap-2 sm:max-w-[75%] ${isUser ? "items-end" : "items-start"}`}
      >
        {msg.toolCalls.map((tc, i) => (
          <div key={i}>
            <ToolCallBadge call={tc} />
            {tc.error && <p className="mt-1 text-xs text-destructive">{tc.error}</p>}
          </div>
        ))}
        {(msg.content || msg.streaming) && (
          <div
            className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
              isUser
                ? "rounded-br-sm bg-primary text-primary-foreground"
                : "rounded-bl-sm border border-border bg-secondary text-foreground"
            }`}
          >
            <div className="break-words whitespace-pre-wrap">{msg.content}</div>
            {msg.streaming && !msg.content && (
              <span className="inline-flex items-center gap-2 text-muted-foreground">
                <Loader2 size={13} className="animate-spin" /> Thinking…
              </span>
            )}
            {msg.orderId && (
              <Link
                to="/app/orders/$id"
                params={{ id: msg.orderId }}
                className="mt-2 inline-block font-medium text-primary-soft underline"
              >
                Track this order
              </Link>
            )}
          </div>
        )}
        {msg.cards?.map((card, i) => (
          <ChatCardView key={i} card={card} onPlaced={onPlaced} />
        ))}
      </div>
    </div>
  );
}

function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    { id: newId(), role: "assistant", content: WELCOME, toolCalls: [], streaming: false },
  ]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const conversationId = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const userId = useRef<string | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      userId.current = data.session?.user.id ?? null;
      const saved = userId.current ? loadSaved(userId.current) : null;
      if (!saved) return;
      conversationId.current = saved.conversationId;
      nextId = saved.messages.length + 1000;
      setMessages(saved.messages);
    });
  }, []);

  useEffect(() => {
    if (!userId.current || isStreaming || messages.length <= 1) return;
    try {
      sessionStorage.setItem(
        STORE,
        JSON.stringify({
          userId: userId.current,
          conversationId: conversationId.current,
          messages,
        }),
      );
    } catch {
      // storage is optional
    }
  }, [messages, isStreaming]);
  const queryClient = useQueryClient();
  const { cart } = useCart();
  const itemCount = cart.data?.items.reduce((n, i) => n + i.quantity, 0) ?? 0;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const patch = (id: string, update: (m: ChatMessage) => ChatMessage) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? update(m) : m)));

  const applyChunk = (id: string, chunk: ChatChunk) => {
    if (chunk.type === "thinking") {
      conversationId.current = chunk.conversation_id;
    } else if (chunk.type === "text") {
      patch(id, (m) => ({ ...m, content: m.content + chunk.content }));
    } else if (chunk.type === "tool_call") {
      patch(id, (m) => ({
        ...m,
        toolCalls: [...m.toolCalls, { tool: chunk.tool, label: chunk.label }],
      }));
    } else if (chunk.type === "card") {
      patch(id, (m) => ({ ...m, cards: [...(m.cards ?? []), chunk.card] }));
    } else if (chunk.type === "tool_result") {
      // show cart changes as they happen
      void queryClient.invalidateQueries({ queryKey: CART_KEY });
      patch(id, (m) => {
        let idx = -1;
        m.toolCalls.forEach((tc, i) => {
          if (tc.tool === chunk.tool && tc.success === undefined) idx = i;
        });
        return {
          ...m,
          toolCalls: m.toolCalls.map((tc, i) =>
            i === idx
              ? { ...tc, success: chunk.success, ...(chunk.error ? { error: chunk.error } : {}) }
              : tc,
          ),
        };
      });
    } else if (chunk.type === "error") {
      patch(id, (m) => ({
        ...m,
        content: m.content ? `${m.content}\n\n${chunk.content}` : chunk.content,
      }));
    }
  };

  const sendMessage = async (text: string) => {
    const message = text.trim();
    if (!message || isStreaming) return;

    const assistantId = newId();
    setMessages((prev) => [
      ...prev,
      { id: newId(), role: "user", content: message, toolCalls: [], streaming: false },
      { id: assistantId, role: "assistant", content: "", toolCalls: [], streaming: true },
    ]);
    setInput("");
    setIsStreaming(true);

    try {
      const { data } = await supabase.auth.getSession();
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session?.access_token ?? ""}`,
        },
        body: JSON.stringify({ message, conversation_id: conversationId.current }),
      });
      if (response.status === 429) {
        const body = (await response.json()) as { error?: string };
        patch(assistantId, (m) => ({ ...m, content: body.error ?? "Please try again later." }));
        return;
      }
      if (!response.ok || !response.body) throw new Error("chat request failed");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6).trim();
          if (payload === "[DONE]") continue;
          try {
            applyChunk(assistantId, JSON.parse(payload) as ChatChunk);
          } catch {
            // ignore a malformed line
          }
        }
      }
    } catch {
      patch(assistantId, (m) => ({
        ...m,
        content: m.content || "Sorry, I ran into an error. Please try again.",
      }));
    } finally {
      patch(assistantId, (m) => ({
        ...m,
        streaming: false,
        toolCalls: m.toolCalls.map((tc) =>
          tc.success === undefined ? { ...tc, success: false } : tc,
        ),
      }));
      setIsStreaming(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: CART_KEY }),
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["preferences"] }),
      ]);
    }
  };

  const handleOrderPlaced = (orderId: string) => {
    setMessages((prev) => [
      ...prev,
      {
        id: newId(),
        role: "assistant",
        content: "🎉 Order placed successfully!",
        toolCalls: [],
        streaming: false,
        orderId,
      },
    ]);
  };

  return (
    <div className="flex h-full">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-3 border-b border-border px-4 py-4 sm:px-6">
          <div className="bg-brand flex h-8 w-8 items-center justify-center rounded-xl">
            <Sparkles size={16} className="text-primary-foreground" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="font-semibold text-foreground">Genie</h1>
            <div className="flex items-center gap-1.5">
              <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" />
              <span className="text-xs text-muted-foreground">AI Food Assistant</span>
            </div>
          </div>
          <Sheet>
            <SheetTrigger asChild>
              <button className="btn-secondary px-3 py-2 lg:hidden" aria-label="Open cart">
                <ShoppingCart size={16} />
                {itemCount}
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-80 border-border bg-card p-0">
              <SheetTitle className="sr-only">Cart</SheetTitle>
              <CartPanel onOrderPlaced={handleOrderPlaced} />
            </SheetContent>
          </Sheet>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6" aria-live="polite">
          {messages.map((msg) => (
            <MessageBubble key={msg.id} msg={msg} onPlaced={handleOrderPlaced} />
          ))}
          <div ref={bottomRef} />
        </div>

        {messages.length <= 1 && (
          <div className="px-4 pb-3 sm:px-6">
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_PROMPTS.map((p) => (
                <button
                  key={p}
                  onClick={() => sendMessage(p)}
                  className="rounded-full border border-border bg-secondary px-3 py-1.5 text-xs text-muted-foreground transition-all hover:border-primary/40 hover:text-foreground"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}

        <form
          className="px-4 pb-4 sm:px-6 sm:pb-6"
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
        >
          <div className="flex items-center gap-3 rounded-2xl border border-border bg-secondary px-4 py-3 transition-colors focus-within:border-primary/50">
            <input
              aria-label="Message Genie"
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-hidden placeholder:text-muted-foreground"
              placeholder="Tell Genie what you want to eat..."
              maxLength={2000}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isStreaming}
            />
            <button
              type="submit"
              aria-label="Send"
              disabled={!input.trim() || isStreaming}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary transition-all hover:bg-primary-soft active:scale-95 disabled:opacity-40"
            >
              {isStreaming ? (
                <Loader2 size={16} className="animate-spin text-primary-foreground" />
              ) : (
                <Send size={16} className="text-primary-foreground" />
              )}
            </button>
          </div>
        </form>
      </div>

      <div className="hidden w-80 shrink-0 flex-col border-l border-border bg-card/50 lg:flex">
        <CartPanel onOrderPlaced={handleOrderPlaced} />
      </div>
    </div>
  );
}
