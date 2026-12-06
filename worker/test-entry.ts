// Local verification entry only: runs the production handlers with a fake
// signed-in visitor (`x-test-user: <id>`) against local workerd + local D1.
// Never deployed: freebuff.manifest.json points at worker/index.ts.
import worker from "./index";
import { setTestUserResolver } from "./auth";

const cookieValue = (request: Request, name: string) => {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
};

setTestUserResolver(async (request) => {
  const id = request.headers.get("x-test-user") ?? cookieValue(request, "x-test-user");
  if (!id) return null;
  const name = request.headers.get("x-test-name") ?? cookieValue(request, "x-test-name") ?? `O'quvchi ${id.toUpperCase()}`;
  const rawEmail = request.headers.get("x-test-email") ?? cookieValue(request, "x-test-email");
  // "none" simulates a session that carries no email claim.
  const email = rawEmail === "none" ? undefined : rawEmail ?? `${id}@example.test`;
  return { sub: id, name, email, email_verified: true };
});

export default worker;
