const ITERATIONS = 100_000;
const SESSION_DAYS = 30;
const COOKIE_NAME = "swm_session";

export type PasswordAuthEnv = {
  DB: any;
};

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function toBase64Url(bytes: Uint8Array): string {
  return toBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function randomBytes(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}

async function digest(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return toBase64Url(new Uint8Array(bytes));
}

export function normalizeEmail(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

export function validateCredentials(email: string, password: string): string | null {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return "Email manzili noto'g'ri.";
  }
  if (password.length < 12 || password.length > 128) {
    return "Parol kamida 12 ta belgidan iborat bo'lishi kerak.";
  }
  return null;
}

export async function hashPassword(password: string, salt = randomBytes(16)): Promise<{ salt: string; hash: string }> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS },
    key,
    256
  );
  return { salt: toBase64Url(salt), hash: toBase64Url(new Uint8Array(bits)) };
}

export async function verifyPassword(password: string, salt: string, expectedHash: string): Promise<boolean> {
  try {
    const result = await hashPassword(password, fromBase64(salt));
    const a = new TextEncoder().encode(result.hash);
    const b = new TextEncoder().encode(expectedHash);
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    return diff === 0;
  } catch {
    return false;
  }
}

export async function createSession(env: PasswordAuthEnv, userId: string): Promise<string> {
  const token = toBase64Url(randomBytes(32));
  const tokenHash = await digest(token);
  const now = Date.now();
  const expiresAt = now + SESSION_DAYS * 24 * 60 * 60 * 1000;
  await env.DB.prepare("DELETE FROM auth_sessions WHERE expires_at <= ?").bind(now).run();
  await env.DB.prepare(
    "INSERT INTO auth_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)"
  ).bind(tokenHash, userId, expiresAt, new Date(now).toISOString()).run();
  return token;
}

export async function getSessionUserId(request: Request, env: PasswordAuthEnv): Promise<string | null> {
  const cookie = request.headers.get("Cookie") ?? "";
  const match = cookie.match(new RegExp("(?:^|;\\s*)" + COOKIE_NAME + "=([^;]+)"));
  if (!match) return null;
  const token = match[1];
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;
  const tokenHash = await digest(token);
  const now = Date.now();
  const row = await env.DB.prepare(
    "SELECT user_id FROM auth_sessions WHERE token_hash = ? AND expires_at > ?"
  ).bind(tokenHash, now).first();
  if (!row?.user_id) return null;
  return String(row.user_id);
}

export async function revokeSession(request: Request, env: PasswordAuthEnv): Promise<void> {
  const cookie = request.headers.get("Cookie") ?? "";
  const match = cookie.match(new RegExp("(?:^|;\\s*)" + COOKIE_NAME + "=([^;]+)"));
  if (!match) return;
  await env.DB.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").bind(await digest(match[1])).run();
}

export function sessionCookie(token: string, secure = true): string {
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly;${secure ? " Secure;" : ""} SameSite=Lax; Max-Age=${SESSION_DAYS * 24 * 60 * 60}`;
}

export function clearSessionCookie(secure = true): string {
  return `${COOKIE_NAME}=; Path=/; HttpOnly;${secure ? " Secure;" : ""} SameSite=Lax; Max-Age=0`;
}

export async function checkAuthRateLimit(
  request: Request,
  env: PasswordAuthEnv,
  scope: string,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const source = new TextEncoder().encode(`${scope}|${ip}`);
  const keyDigest = await crypto.subtle.digest("SHA-256", source);
  const key = toBase64Url(new Uint8Array(keyDigest));
  const now = Date.now();
  await env.DB.prepare("DELETE FROM auth_rate_limits WHERE expires_at <= ?").bind(now).run();
  const expiresAt = now + windowMs;
  await env.DB.prepare(
    `INSERT INTO auth_rate_limits (key, attempts, window_started_at, expires_at)
     VALUES (?, 1, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       attempts = CASE WHEN auth_rate_limits.expires_at <= ? THEN 1 ELSE auth_rate_limits.attempts + 1 END,
       window_started_at = CASE WHEN auth_rate_limits.expires_at <= ? THEN ? ELSE auth_rate_limits.window_started_at END,
       expires_at = CASE WHEN auth_rate_limits.expires_at <= ? THEN ? ELSE auth_rate_limits.expires_at END`
  ).bind(key, now, expiresAt, now, now, now, now, expiresAt).run();
  const row = await env.DB.prepare("SELECT attempts, expires_at FROM auth_rate_limits WHERE key = ?").bind(key).first() as { attempts: number; expires_at: number } | null;
  const retryAfterSeconds = Math.max(1, Math.ceil(((row?.expires_at ?? expiresAt) - now) / 1000));
  return { allowed: (row?.attempts ?? 0) <= limit, retryAfterSeconds };
}
