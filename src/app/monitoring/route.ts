import * as Sentry from "@sentry/nextjs";

const browserDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

export async function POST(request: Request) {
  if (!browserDsn) return new Response(null, { status: 404 });

  const headers = new Headers(request.headers);
  // Cloudflare rejects requests to its own hosts that already carry this header.
  headers.delete("cf-connecting-ip");

  const forwarded = new Request(request.url, {
    method: "POST",
    headers,
    body: await request.arrayBuffer(),
  });

  return Sentry.handleTunnelRequest(forwarded, { allowedDsns: [browserDsn] });
}
