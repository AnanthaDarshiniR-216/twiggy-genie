// Signed, expiring per-user tokens for MCP. No database table is needed; changing
// MCP_TOKEN_SECRET (or the service role key) cancels every token at once.
export const MCP_TOKEN_DAYS = 7;

const encoder = new TextEncoder();
const b64 = (bytes: ArrayBuffer) => Buffer.from(bytes).toString("base64url");

async function hmac(text: string): Promise<string> {
  const secret = process.env["MCP_TOKEN_SECRET"] || process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secret) throw new Error("MCP token secret is not configured");
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(`twiggy-mcp:${secret}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return b64(await crypto.subtle.sign("HMAC", key, encoder.encode(text)));
}

export async function signMcpToken(userId: string, now = Date.now()) {
  const expires = Math.floor(now / 1000) + MCP_TOKEN_DAYS * 86_400;
  const body = `${userId}.${expires}`;
  return {
    token: `tg_${body}.${await hmac(body)}`,
    expires_at: new Date(expires * 1000).toISOString(),
  };
}

export async function verifyMcpToken(token: string, now = Date.now()): Promise<string | null> {
  const match = /^tg_([0-9a-f-]{36})\.(\d+)\.([\w-]+)$/i.exec(token);
  if (!match) return null;
  const [, userId, expires, signature] = match as unknown as [string, string, string, string];
  if (Number(expires) * 1000 <= now) return null;
  const expected = await hmac(`${userId}.${expires}`);
  if (expected.length !== signature.length) return null;
  let diff = 0;
  for (let i = 0; i < expected.length; i++)
    diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0 ? userId : null;
}
