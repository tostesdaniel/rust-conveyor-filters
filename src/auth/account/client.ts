import type { BetterAuthClientPlugin } from "better-auth";

import type { accountSettings } from "./plugin";

export const accountSettingsClient = () =>
  ({
    id: "account-settings",
    $InferServerPlugin: {} as ReturnType<typeof accountSettings>,
    pathMethods: { "/unlink-discord": "POST" },
    atomListeners: [
      {
        matcher: (path) => path === "/unlink-discord",
        signal: "$sessionSignal",
      },
    ],
  }) satisfies BetterAuthClientPlugin;
