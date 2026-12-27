import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { rpc: async () => ({ data: null, error: { message: "missing" } }) },
}));

import {
  enforceLimit,
  LIMITS,
  resetMemoryLimits,
  takeFromMemory,
} from "@/lib/twiggy/limits.server";
import {
  checkAllergenViolation,
  citySpellings,
  COMMON_ALLERGENS,
  isExplicitConfirmation,
} from "@/lib/twiggy/rules";

describe("usage limits", () => {
  beforeEach(resetMemoryLimits);

  it("stops one person after the per-minute limit, without affecting others", async () => {
    for (let i = 0; i < LIMITS.chat.perMinute; i++) await enforceLimit("a", "chat");
    await expect(enforceLimit("a", "chat")).rejects.toMatchObject({ status: 429 });
    await expect(enforceLimit("b", "chat")).resolves.toBeUndefined();
  });

  it("opens again when the window ends", () => {
    expect(takeFromMemory("k", 60, 1, 0)).toBe(true);
    expect(takeFromMemory("k", 60, 1, 1000)).toBe(false);
    expect(takeFromMemory("k", 60, 1, 60_000)).toBe(true);
  });
});

describe("city and allergen fixes", () => {
  it("finds both spellings of Bengaluru", () => {
    expect(citySpellings("bangalore")).toEqual(["Bengaluru", "Bangalore"]);
    expect(citySpellings("Madurai")).toEqual(["Madurai"]);
  });

  it("lets sesame be declared and blocks it", () => {
    expect(COMMON_ALLERGENS).toContain("sesame");
    expect(checkAllergenViolation({ allergens: ["sesame"] }, ["til"])).toMatch(/sesame/);
  });

  it.each(["no", "yes but add a coke", "do not confirm", "is it confirmed?", "ok"])(
    "does not treat %j as consent",
    (m) => expect(isExplicitConfirmation(m)).toBe(false),
  );
});

describe("replies the app asks for are accepted", () => {
  it.each(["confirm order", "Confirm over budget.", "yes", "yes, place the order"])(
    "accepts %j",
    (m) => expect(isExplicitConfirmation(m)).toBe(true),
  );
});

describe("the committed .env holds only values that are safe to publish", () => {
  const lines = readFileSync(".env", "utf8")
    .split("\n")
    .filter((l) => l.includes("="));

  it("uses only public names", () => {
    const names = lines.map((l) => l.slice(0, l.indexOf("=")));
    for (const n of names) expect(n).toMatch(/^(VITE_|SUPABASE_(URL|PUBLISHABLE_KEY|PROJECT_ID)$)/);
  });

  it("holds no secret-looking value", () => {
    const text = lines.join("\n");
    expect(text).not.toMatch(/sb_secret_|sk-[A-Za-z0-9]{8}|PRIVATE KEY/);
    for (const jwt of text.match(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g) ?? [])
      expect(Buffer.from(jwt.split(".")[1]!, "base64url").toString()).not.toMatch(/service_role/);
  });
});
