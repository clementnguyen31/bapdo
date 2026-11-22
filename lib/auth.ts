// Single-password protection.
// The session cookie holds an HMAC of a fixed message keyed by APP_PASSWORD:
// it can't be forged without the password, and changing the password logs everyone out.
// Uses Web Crypto so it runs both in the proxy and in server code.

export const SESSION_COOKIE = "session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 180; // 180 days

const encoder = new TextEncoder();

async function hmacHex(key: string, message: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(message));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string): boolean {
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  let diff = left.length ^ right.length;
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  }
  return diff === 0;
}

function requireEnv(name: "APP_PASSWORD" | "INGEST_TOKEN"): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

export async function expectedSessionToken(): Promise<string> {
  return hmacHex(requireEnv("APP_PASSWORD"), "dashboard-session-v1");
}

export async function isValidSessionToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  return safeEqual(token, await expectedSessionToken());
}

export async function isValidPassword(password: string): Promise<boolean> {
  // Compare HMACs so the comparison length doesn't depend on the input.
  const key = "password-check";
  return safeEqual(await hmacHex(key, password), await hmacHex(key, requireEnv("APP_PASSWORD")));
}

export function isValidIngestToken(authorizationHeader: string | null): boolean {
  const match = authorizationHeader?.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  return safeEqual(match[1].trim(), requireEnv("INGEST_TOKEN"));
}
