import { afterEach, describe, expect, it, vi } from "vitest";

const DSN = "https://abc123@errors.example.com/1";

function envelope(dsn: string) {
  return `${JSON.stringify({ dsn, event_id: "e".repeat(32) })}\n{"type":"event"}\n{}`;
}

async function loadRoute(dsn: string | undefined) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", dsn ?? "");
  return import("./route");
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /monitoring", () => {
  it("forwards to the DSN host without cf-connecting-ip", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { POST } = await loadRoute(DSN);

    const body = envelope(DSN);
    const response = await POST(
      new Request("https://site.example.com/monitoring", {
        method: "POST",
        headers: {
          "content-length": String(body.length),
          "cf-connecting-ip": "203.0.113.7",
          "user-agent": "test-agent",
        },
        body,
      }),
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(String(url)).toContain("errors.example.com/api/1/envelope/");
    const sent = new Headers(init.headers);
    expect(sent.has("cf-connecting-ip")).toBe(false);
    expect(sent.get("user-agent")).toBe("test-agent");
  });

  it("rejects envelopes for another DSN", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { POST } = await loadRoute(DSN);

    const body = envelope("https://other@evil.example.com/9");
    const response = await POST(
      new Request("https://site.example.com/monitoring", {
        method: "POST",
        headers: { "content-length": String(body.length) },
        body,
      }),
    );

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 413 for a body over 1 MB without a content-length", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { POST } = await loadRoute(DSN);

    const chunk = new Uint8Array(256 * 1024);
    let sent = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent >= 5) return controller.close();
        sent++;
        controller.enqueue(chunk);
      },
    });

    const response = await POST(
      new Request("https://site.example.com/monitoring", {
        method: "POST",
        body,
        duplex: "half",
      } as RequestInit),
    );

    expect(response.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 413 when content-length declares over 1 MB", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { POST } = await loadRoute(DSN);

    const response = await POST(
      new Request("https://site.example.com/monitoring", {
        method: "POST",
        headers: { "content-length": String(2 * 1024 * 1024) },
        body: "x",
      }),
    );

    expect(response.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 404 when no browser DSN is configured", async () => {
    const { POST } = await loadRoute(undefined);

    const response = await POST(
      new Request("https://site.example.com/monitoring", { method: "POST" }),
    );

    expect(response.status).toBe(404);
  });
});
