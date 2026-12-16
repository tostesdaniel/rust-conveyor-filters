import { NextResponse, type NextRequest } from "next/server";
import { createHostGate, readHostConfig } from "@/auth/host";

let gate: ReturnType<typeof createHostGate> | undefined;

export default async function middleware(request: NextRequest) {
  gate ??= createHostGate(readHostConfig(process.env));
  return (await gate(request)) ?? NextResponse.next();
}

// No matcher: the admin host checks Access on every request, static files included.
