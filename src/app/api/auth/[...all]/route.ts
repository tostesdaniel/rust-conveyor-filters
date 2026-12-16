async function handle(request: Request) {
  const { auth } = await import("@/auth/server");
  return auth.handler(request);
}

export const GET = handle;
export const POST = handle;
