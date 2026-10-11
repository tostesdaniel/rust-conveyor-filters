/** Whether production serves the auth route. */
export const AUTH_LIVE_IN_PRODUCTION = false;

export function isAuthRouteEnabled(
  deployEnv: string,
  liveInProduction = AUTH_LIVE_IN_PRODUCTION,
) {
  return deployEnv !== "production" || liveInProduction;
}

type AuthHandler = (request: Request) => Promise<Response>;

/** Route handlers that answer 404 without loading the auth instance when disabled. */
export function createAuthRouteHandlers(
  enabled: boolean,
  loadHandler: () => Promise<AuthHandler>,
) {
  const handle = async (request: Request) => {
    if (!enabled) return new Response("Not Found", { status: 404 });
    return (await loadHandler())(request);
  };
  return { GET: handle, POST: handle };
}
