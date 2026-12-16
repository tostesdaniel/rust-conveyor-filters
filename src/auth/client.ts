import {
  adminClient,
  emailOTPClient,
  inferAdditionalFields,
  usernameClient,
} from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import { accountSettingsClient } from "./account/client";
import type { Auth } from "./create-auth";
import { steamClient } from "./steam/client";

export const authClient = createAuthClient({
  plugins: [
    steamClient(),
    usernameClient({ displayUsername: false }),
    adminClient(),
    emailOTPClient(),
    accountSettingsClient(),
    inferAdditionalFields<Auth>(),
  ],
});
