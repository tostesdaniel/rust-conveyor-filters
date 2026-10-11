import {
  NextResponse,
  type NextFetchEvent,
  type NextRequest,
} from "next/server";
import { createHostGate, readHostConfig } from "@/auth/host";
import { clerkMiddleware } from "@clerk/nextjs/server";

const clerk = clerkMiddleware();

const CLERK_PATHS = [
  /^\/(?!_next|[^?]*\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*$/,
  /^\/(?:api|trpc)/,
  /^\/__clerk\//,
];

let host: ReturnType<typeof readHostConfig> | undefined;
let gate: ReturnType<typeof createHostGate> | undefined;

export default async function middleware(
  request: NextRequest,
  event: NextFetchEvent,
) {
  host ??= readHostConfig(process.env);
  gate ??= createHostGate(host);

  const blocked = await gate(request);
  if (blocked) return blocked;

  const { pathname } = request.nextUrl;
  if (
    host.kind === "public" &&
    CLERK_PATHS.some((path) => path.test(pathname))
  ) {
    return clerk(request, event);
  }
  return NextResponse.next();
}

// No matcher: the admin host checks Access on every request, static files included.
