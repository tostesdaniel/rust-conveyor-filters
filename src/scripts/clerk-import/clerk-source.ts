import type { ClerkUserRecord } from "./plan";

const CLERK_API = "https://api.clerk.com/v1";

export type ClerkInstance = "production" | "development";

export type ClerkSourceOptions = {
  secretKey: string;
  fetch: typeof fetch;
  pageSize: number;
  timeoutMs: number;
  maxAttempts: number;
  sleep: (ms: number) => Promise<void>;
};

export type ClerkUserPage = { offset: number; records: ClerkUserRecord[] };

export function clerkInstanceOf(secretKey: string): ClerkInstance {
  if (secretKey.startsWith("sk_live_")) return "production";
  if (secretKey.startsWith("sk_test_")) return "development";
  throw new Error("CLERK_SECRET_KEY is not a Clerk secret key");
}

/** Every Clerk user, oldest first, so users who sign up mid-run land on later pages. */
export async function* fetchClerkUserPages(
  options: ClerkSourceOptions,
): AsyncGenerator<ClerkUserPage> {
  for (let offset = 0; ; offset += options.pageSize) {
    const params = new URLSearchParams({
      limit: String(options.pageSize),
      offset: String(offset),
      order_by: "+created_at",
    });
    const records = (await getJson(
      `${CLERK_API}/users?${params}`,
      options,
    )) as ClerkUserRecord[];
    yield { offset, records };
    if (records.length < options.pageSize) return;
  }
}

export async function countClerkUsers(options: ClerkSourceOptions) {
  const body = (await getJson(`${CLERK_API}/users/count`, options)) as {
    total_count: number;
  };
  return body.total_count;
}

class FatalClerkError extends Error {}

async function getJson(url: string, options: ClerkSourceOptions) {
  const path = new URL(url).pathname + new URL(url).search;
  for (let attempt = 1; ; attempt++) {
    let failure: string;
    let waitMs = 1000 * 2 ** (attempt - 1);
    try {
      const response = await options.fetch(url, {
        headers: { authorization: `Bearer ${options.secretKey}` },
        signal: AbortSignal.timeout(options.timeoutMs),
      });
      if (response.ok) return await response.json();

      failure = `Clerk answered ${response.status} for ${path}`;
      if (response.status === 429) {
        const retryAfter = Number(response.headers.get("retry-after"));
        if (retryAfter > 0) waitMs = retryAfter * 1000;
      } else if (response.status < 500) {
        throw new FatalClerkError(failure);
      }
    } catch (error) {
      if (error instanceof FatalClerkError) {
        throw error;
      }
      failure = `Request to Clerk failed for ${path}: ${String(error)}`;
    }

    if (attempt >= options.maxAttempts) throw new Error(failure);
    console.warn(`${failure}. Retrying in ${waitMs / 1000}s.`);
    await options.sleep(waitMs);
  }
}
