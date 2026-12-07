export type AuthUser = {
  sub: string;
  name: string;
  email?: string;
  picture?: string;
};

type AuthEnv = { DB: any };

// Only the local test entry may inject a visitor. Production authentication
// is exclusively resolved from the opaque, server-side session cookie.
let testResolver: ((request: Request, env: AuthEnv) => Promise<AuthUser | null>) | null = null;

export function setTestUserResolver(fn: ((request: Request, env: AuthEnv) => Promise<AuthUser | null>) | null) {
  testResolver = fn;
}

export async function resolveUser(request: Request, env: AuthEnv): Promise<AuthUser | null> {
  if (!testResolver) return null;
  return testResolver(request, env);
}
