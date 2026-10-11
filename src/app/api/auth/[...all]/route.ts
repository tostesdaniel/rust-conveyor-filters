import { createAuthRouteHandlers, isAuthRouteEnabled } from "@/auth/route";

import { deployEnv } from "@/lib/deploy-env";

export const { GET, POST } = createAuthRouteHandlers(
  isAuthRouteEnabled(deployEnv),
  async () => (await import("@/auth/server")).auth.handler,
);
