import {
  accessIssuer,
  accessKeysFor,
  checkAccess,
  type AccessKeys,
} from "./access";

export type HostConfig =
  | { kind: "public" }
  | {
      kind: "admin";
      adminUserIds: string[];
      access: { teamDomain: string; audience: string };
    };

type Env = Record<string, string | undefined>;

/** The same image serves the public site or, with `ADMIN_MODE=true`, the admin host. */
export function readHostConfig(env: Env): HostConfig {
  if (env.ADMIN_MODE !== "true") return { kind: "public" };

  const adminUserIds = (env.ADMIN_USER_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  const teamDomain = env.CF_ACCESS_TEAM_DOMAIN?.trim();
  const audience = env.CF_ACCESS_AUD?.trim();

  if (!teamDomain || !audience) {
    throw new Error("ADMIN_MODE needs CF_ACCESS_TEAM_DOMAIN and CF_ACCESS_AUD");
  }
  if (adminUserIds.length === 0) {
    throw new Error("ADMIN_MODE needs at least one ID in ADMIN_USER_IDS");
  }
  return { kind: "admin", adminUserIds, access: { teamDomain, audience } };
}

export function isAdminPath(pathname: string) {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

const HEALTH_CHECK_PATH = "/api/health";

/**
 * Returns the response that ends a request at the edge of the app, or null
 * when the request may go on to the route.
 */
export function createHostGate(
  config: HostConfig,
  keys?: AccessKeys,
): (request: Request) => Promise<Response | null> {
  if (config.kind === "public") {
    return async (request) =>
      isAdminPath(new URL(request.url).pathname)
        ? new Response("Not Found", { status: 404 })
        : null;
  }

  const accessKeys = keys ?? accessKeysFor(config.access.teamDomain);
  const expected = {
    audience: config.access.audience,
    issuer: accessIssuer(config.access.teamDomain),
  };

  return async (request) => {
    const { pathname } = new URL(request.url);
    // The container's own health check comes from inside the container, not through the tunnel.
    if (pathname === HEALTH_CHECK_PATH && request.method === "GET") return null;

    const access = await checkAccess(request, accessKeys, expected);
    if (!access.allowed) return new Response("Forbidden", { status: 403 });

    if (pathname === "/") {
      return new Response(null, {
        status: 307,
        headers: { location: "/admin" },
      });
    }
    return null;
  };
}
