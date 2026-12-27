// Usage limits for the two things that cost money: AI chat and Google Maps.
// Counts are kept in the database (docs/sql/phase-1.sql). Until that function
// is installed, or if it fails, each server instance counts in memory instead.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { AppError } from "./service.server";

export const LIMITS = {
  chat: { perMinute: 10, perDay: 200, everyonePerDay: 2000 },
  maps: { perMinute: 10, perDay: 60, everyonePerDay: 1000 },
  mcp: { perMinute: 60, perDay: 1000, everyonePerDay: 10000 },
} as const;

const memory = new Map<string, { count: number; resetAt: number }>();

export function takeFromMemory(key: string, seconds: number, max: number, now = Date.now()) {
  const slot = memory.get(key);
  if (!slot || now >= slot.resetAt) {
    memory.set(key, { count: 1, resetAt: now + seconds * 1000 });
    return true;
  }
  slot.count += 1;
  return slot.count <= max;
}

export const resetMemoryLimits = () => memory.clear();

async function take(key: string, seconds: number, max: number): Promise<boolean> {
  // The generated database types do not list this function until Lovable regenerates them.
  const db = supabaseAdmin as unknown as {
    rpc(name: string, args: object): PromiseLike<{ data: unknown; error: unknown }>;
  };
  const { data, error } = await db.rpc("take_rate_limit", {
    p_key: key,
    p_window_seconds: seconds,
    p_max: max,
  });
  if (!error && typeof data === "boolean") return data;
  console.warn("[twiggy] durable rate limit unavailable; counting in memory");
  return takeFromMemory(key, seconds, max);
}

export async function enforceLimit(userId: string, kind: keyof typeof LIMITS): Promise<void> {
  const limit = LIMITS[kind];
  if (!(await take(`${kind}:min:${userId}`, 60, limit.perMinute)))
    throw new AppError(429, "You're going a bit fast. Please wait a minute and try again.");
  if (!(await take(`${kind}:day:${userId}`, 86_400, limit.perDay)))
    throw new AppError(429, "You've reached today's limit. Please try again tomorrow.");
  if (!(await take(`${kind}:day:all`, 86_400, limit.everyonePerDay)))
    throw new AppError(429, "Twiggy Genie is at today's limit. Please try again tomorrow.");
}
