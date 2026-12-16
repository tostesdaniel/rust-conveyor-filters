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
      skipAccess: boolean;
    };

type Env = Record<string, string | undefined>;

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
  return {
    kind: "admin",
    adminUserIds,
    access: { teamDomain, audience },
    skipAccess:
      env.ADMIN_SKIP_ACCESS === "true" && env.NODE_ENV !== "production",
  };
}

export function isAdminPath(pathname: string) {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

const HEALTH_CHECK_PATH = "/api/health";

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
    // Health checks come from inside the container without Access headers.
    if (pathname === HEALTH_CHECK_PATH && request.method === "GET") return null;

    if (!config.skipAccess) {
      const access = await checkAccess(request, accessKeys, expected);
      if (!access.allowed) return new Response("Forbidden", { status: 403 });
    }

    if (pathname === "/") {
      return new Response(null, {
        status: 307,
        headers: { location: "/admin" },
      });
    }
    return null;
  };
}
