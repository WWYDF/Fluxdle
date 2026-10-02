import { NextResponse } from "next/server";
import { OAUTH_COOKIE, createOAuthState, getAuthorizeUrl } from "@/core/fluxer";

export async function GET() {
  const { state, verifier } = createOAuthState();
  const res = NextResponse.redirect(getAuthorizeUrl(state, verifier));
  // Fluxer auth codes live 10 minutes, so the state cookie doesn't need to outlast that.
  res.cookies.set(OAUTH_COOKIE, `${state}.${verifier}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/fluxer",
    maxAge: 60 * 10,
  });
  return res;
}
