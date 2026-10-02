import { NextResponse } from "next/server";
import { clearSession } from "@/core/auth";

export async function POST() {
  await clearSession();
  // Relative, so it isn't rewritten to the internal host behind a reverse proxy.
  return new NextResponse(null, { status: 303, headers: { Location: "/" } });
}
