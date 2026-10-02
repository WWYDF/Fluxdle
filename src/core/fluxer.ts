import { createHash, randomBytes } from "crypto";

// From https://fluxer.app/.well-known/fluxer (endpoints.api_public / endpoints.media).
const API = "https://api.fluxer.app/v1";
const MEDIA = "https://fluxerusercontent.com";

const CLIENT_ID = process.env.FLUXER_CLIENT_ID!;
const CLIENT_SECRET = process.env.FLUXER_CLIENT_SECRET!;
const REDIRECT_URI = process.env.FLUXER_REDIRECT_URI!;

/** Holds `state.verifier` between the login redirect and the callback. */
export const OAUTH_COOKIE = "fluxer_oauth";

export type FluxerUser = {
  id: string;
  username: string;
  discriminator: string;
  global_name: string | null;
  avatar: string | null;
};

const base64url = (buf: Buffer) => buf.toString("base64url");

/** A random `state` and PKCE verifier to stash in a cookie for the callback to check. */
export function createOAuthState() {
  return { state: base64url(randomBytes(16)), verifier: base64url(randomBytes(32)) };
}

export function getAuthorizeUrl(state: string, verifier: string) {
  const url = new URL(`${API}/oauth2/authorize`);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    scope: "identify",
    state,
    code_challenge: base64url(createHash("sha256").update(verifier).digest()),
    code_challenge_method: "S256",
  }).toString();
  return url.toString();
}

export async function exchangeCode(code: string, verifier: string): Promise<string> {
  const res = await fetch(`${API}/oauth2/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64")}`,
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT_URI,
      code_verifier: verifier,
    }),
  });
  if (!res.ok) throw new Error(`Fluxer token exchange failed: ${res.status} ${await res.text()}`);
  const { access_token } = (await res.json()) as { access_token: string };
  return access_token;
}

export async function getFluxerUser(accessToken: string): Promise<FluxerUser> {
  const res = await fetch(`${API}/users/@me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Fluxer user fetch failed: ${res.status} ${await res.text()}`);
  return res.json();
}

export function getAvatarUrl(user: FluxerUser) {
  if (!user.avatar) return null;
  const ext = user.avatar.startsWith("a_") ? "gif" : "webp";
  return `${MEDIA}/avatars/${user.id}/${user.avatar}.${ext}?size=128`;
}
