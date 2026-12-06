import { createFreebuffAuth, type FreebuffAuth, type FreebuffUser } from "@freebuff/auth";

type AuthEnv = {
  FREEBUFF_CLIENT_ID: string;
  FREEBUFF_ISSUER?: string;
  APP_ORIGIN: string;
};

/**
 * One auth instance per incoming Request. The instance keeps per-request
 * state (the wrapper records refreshed cookies on it), so it must be the same
 * object inside the wrapper and inside the route handlers for that request.
 * Keying the cache by the Request object means nothing is shared across
 * requests, which the Workers runtime requires for promise settlement.
 */
const requestAuth = new WeakMap<Request, FreebuffAuth>();

export function authFor(request: Request, env: AuthEnv): FreebuffAuth {
  let inst = requestAuth.get(request);
  if (!inst) {
    inst = createFreebuffAuth({
      clientId: env.FREEBUFF_CLIENT_ID,
      issuer: env.FREEBUFF_ISSUER,
      baseUrl: env.APP_ORIGIN,
      allowInsecureLocalhost:
        env.APP_ORIGIN.startsWith("http://localhost") || env.APP_ORIGIN.startsWith("http://127.0.0.1"),
    });
    requestAuth.set(request, inst);
  }
  return inst;
}

/**
 * Test seam: the local verification entry replaces this resolver so the same
 * request handlers can be exercised with a fake visitor. Never called by the
 * production entry, and no runtime input can reach it.
 */
let testResolver: ((request: Request, env: AuthEnv) => Promise<FreebuffUser | null>) | null = null;

export function setTestUserResolver(fn: ((request: Request, env: AuthEnv) => Promise<FreebuffUser | null>) | null) {
  testResolver = fn;
}

export async function resolveUser(request: Request, env: AuthEnv): Promise<FreebuffUser | null> {
  if (testResolver) return testResolver(request, env);
  try {
    return await authFor(request, env).getUser(request);
  } catch {
    // A verification problem (issuer unreachable, malformed session) must land
    // the visitor on the sign-in screen, never on a broken app screen.
    return null;
  }
}
