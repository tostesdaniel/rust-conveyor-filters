import * as Sentry from "@sentry/nextjs";

const browserDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

const MAX_BODY_BYTES = 1024 * 1024;

async function readCappedBody(request: Request): Promise<Uint8Array<ArrayBuffer> | null> {
  const declared = Number(request.headers.get("content-length"));
  if (declared > MAX_BODY_BYTES) return null;
  if (!request.body) return new Uint8Array();

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export async function POST(request: Request) {
  if (!browserDsn) return new Response(null, { status: 404 });

  const body = await readCappedBody(request);
  if (!body) return new Response(null, { status: 413 });

  const headers = new Headers(request.headers);
  // Cloudflare rejects requests to its own hosts that already carry this header.
  headers.delete("cf-connecting-ip");

  const forwarded = new Request(request.url, {
    method: "POST",
    headers,
    body,
  });

  return Sentry.handleTunnelRequest(forwarded, { allowedDsns: [browserDsn] });
}
