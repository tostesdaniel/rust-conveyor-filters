import type { BetterAuthClientPlugin } from "better-auth";

import type { steam } from "./plugin";

export const steamClient = () =>
  ({
    id: "steam",
    $InferServerPlugin: {} as ReturnType<typeof steam>,
    pathMethods: {
      "/sign-in/steam": "POST",
      "/steam/link": "POST",
      "/steam/create-account": "POST",
    },
  }) satisfies BetterAuthClientPlugin;
