import { NextRequest, NextResponse } from "next/server";
import { setSession } from "@/core/auth";
import { OAUTH_COOKIE, exchangeCode, getAvatarUrl, getFluxerUser } from "@/core/fluxer";
import { prisma } from "@/core/prisma";

// A relative Location keeps the browser on whatever domain it came from. `req.url`
// can't be used: behind a reverse proxy its host is the internal one (localhost).
const redirectHome = () => new NextResponse(null, { status: 307, headers: { Location: "/" } });

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const [savedState, verifier] = req.cookies.get(OAUTH_COOKIE)?.value.split(".") ?? [];

  // Denied consent, a stale/forged request, or a missing cookie all just bounce home.
  if (!code || !state || !verifier || state !== savedState) {
    return redirectHome();
  }

  try {
    const token = await exchangeCode(code, verifier);
    const fluxerUser = await getFluxerUser(token);

    // Kept in sync with Fluxer on every login.
    const profile = { username: fluxerUser.username, avatarUrl: getAvatarUrl(fluxerUser) };
    await prisma.user.upsert({
      where: { fluxerId: fluxerUser.id },
      update: profile,
      create: { fluxerId: fluxerUser.id, ...profile },
    });

    await setSession(fluxerUser.id);
  } catch (err) {
    console.error(err);
  }

  const res = redirectHome();
  res.cookies.delete({ name: OAUTH_COOKIE, path: "/api/auth/fluxer" });
  return res;
}
