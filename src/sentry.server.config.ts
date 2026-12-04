import * as Sentry from "@sentry/nextjs";

import { deployEnv } from "@/lib/deploy-env";
import { SENTRY_TUNNEL_PATH } from "@/lib/sentry";

const dsn = process.env.SENTRY_DSN;
const browserDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: deployEnv,
  release: process.env.NEXT_PUBLIC_COMMIT_SHA || undefined,
  integrations: [
    Sentry.serveTunnelIntegration({
      path: SENTRY_TUNNEL_PATH,
      allowedDsns: browserDsn ? [browserDsn] : [],
    }),
  ],
});
