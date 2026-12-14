import { createSession, destroySession, getSession } from "@/core/auth";
import { appLogger } from "@/core/plugins/logger";
import { parseBody } from "@/core/plugins/parser";
import { prisma } from "@/core/plugins/prisma";
import type { BunRequest } from "bun";
import { UpdateAccountSchema } from "./schemas";
import { HttpError } from "@/core/functions/utilities";
import { removeLivePlayer } from "@/core/functions/live";

const logger = appLogger("Auth");
const API = Bun.env.FLUXER_API_URL!;
const CLIENT_ID = Bun.env.BUN_PUBLIC_FLUXER_CLIENT_ID!;
const REDIRECT_URI = Bun.env.FLUXER_REDIRECT_URI!;
const CLIENT_SECRET = Bun.env.FLUXER_CLIENT_SECRET!;
const MEDIA = Bun.env.FLUXER_MEDIA_URL!;

const randomString = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
const redirect = (location: string) => new Response(null, { status: 302, headers: { Location: location } });

export const authRoutes = {

  // Login with Fluxer
  "/api/auth/login": {
    async GET(req: BunRequest<"/api/auth/login">) {
      const state = randomString();
      const verifier = randomString();

      // Optional server to link on login. Restricted so it can't contain the cookie's "." separator.
      const requested = new URL(req.url).searchParams.get("serverId") ?? "";
      const serverId = /^[\w-]{1,64}$/.test(requested) ? requested : "";

      // Read and deleted again in /api/auth/callback
      req.cookies.set("oauth", `${state}.${verifier}.${serverId}`, {
        httpOnly: true,
        secure: Bun.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/api/auth",
        maxAge: 600, // expires after 10 mins
      });

      // The consent page is a web route: the leading slash intentionally drops API's /api path (and there's no /v1).
      const url = new URL("/oauth2/authorize", API);
      url.search = new URLSearchParams({
        response_type: "code",
        client_id: CLIENT_ID,
        redirect_uri: REDIRECT_URI,
        scope: "identify",
        state,
        code_challenge: new Bun.CryptoHasher("sha256").update(verifier).digest("base64url"),
        code_challenge_method: "S256",
      }).toString();

      return new Response(null, { status: 302, headers: { Location: url.toString() } });
    }
  },

  // OAuth2 Callback for Login
  "/api/auth/callback": {
    async GET(req: BunRequest<"/api/auth/callback">) {
      const params = new URL(req.url).searchParams;
      const code = params.get("code");
      const state = params.get("state");

      // Read the cookie set from /login, then delete it
      const [expectedState, verifier, serverId] = (req.cookies.get("oauth") ?? "").split(".");
      req.cookies.delete({ name: "oauth", path: "/api/auth" });

      // Back to the game, keeping ?serverId= so a retry still links the server.
      const home = (query = "") => {
        const search = new URLSearchParams(query);
        if (serverId) search.set("serverId", serverId);
        return search.size ? `/?${search}` : "/";
      };

      // ?error = user hit "cancel" (missing or mismatched state = expired or forged)
      if (params.has("error") || !code || !verifier || !state || state !== expectedState) {
        return redirect(home("login=failed"));
      }

      // 1. Exchange the code for an access token (form not JSON)
      // Not new URL("/v1/...", API): a leading slash would drop API's /api path.
      const tokenRes = await fetch(`${API}/v1/oauth2/token`, {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: REDIRECT_URI,
          code_verifier: verifier,
          client_id: CLIENT_ID,
          client_secret: CLIENT_SECRET,
        }),
      });

      if (!tokenRes.ok) {
        logger.error("Callback Token exchange failed.", tokenRes.status, await tokenRes.text());
        return redirect(home("login=failed"));
      }

      const { access_token } = (await tokenRes.json() as { access_token: string });

      // 2. Find out who just logged in
      const userRes = await fetch(`${API}/v1/oauth2/userinfo`, {
        headers: { Authorization: `Bearer ${access_token}` }
      });

      if (!userRes.ok) {
        logger.error("Callback Userinfo failed", userRes.status, await userRes.text());
        return redirect(home("login=failed"));
      }

      const user = (await userRes.json()) as { id: string, username: string, discriminator: string, avatar: string | null };
      const avatarUrl = user.avatar
        ? `${MEDIA}/avatars/${user.id}/${user.avatar}.${user.avatar.startsWith("a_") ? "gif" : "webp"}`
        : null;
      
      // Only link servers the bot knows about: User.serverId is a foreign key, so an unknown id would fail the upsert.
      const server = serverId ? await prisma.server.findUnique({ where: { id: serverId }, select: { id: true } }) : null;
      const link = server ? { serverId: server.id } : {};

      // 3. Create or refresh the local user, then start a new session
      await prisma.user.upsert({
        where: { fluxerId: user.id },
        create: { fluxerId: user.id, username: user.username, descriminator: user.discriminator, avatarUrl, ...link },
        update: { username: user.username, descriminator: user.discriminator, avatarUrl, ...link },
      });

      await createSession(req, user.id);

      return redirect(home());
    }
  },
  
  // Logout (delete cookie)
  "/api/auth/logout": {
    async POST(req: BunRequest<"/api/auth/logout">) {
      await destroySession(req);
      return new Response(null, { status: 204 });
    }
  },
  
  // Get own user info
  "/api/auth/me": {
    async GET(req: BunRequest<"/api/auth/me">) {
      const session = await getSession(req);
      if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

      const { fluxerId, username, descriminator, avatarUrl, serverId, createdAt } = session.user;
      return Response.json({ id: fluxerId, username, descriminator, avatarUrl, serverId, createdAt });
    },

    async PATCH(req: BunRequest<"/api/auth/me">) {
      const session = await getSession(req);
      if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

      const { serverId } = await parseBody(req, UpdateAccountSchema);
      if (serverId) {
        const server = await prisma.server.findUnique({ where: { id: serverId }, select: { id: true } });
        if (!server) throw new HttpError(404, "No server with that ID has registered the bot.");
      }

      const user = await prisma.user.update({ where: { fluxerId: session.userId }, data: { serverId } });
      return Response.json({
        id: user.fluxerId,
        username: user.username,
        descriminator: user.descriminator,
        avatarUrl: user.avatarUrl,
        serverId: user.serverId,
        createdAt: user.createdAt,
      });
    },

    async DELETE(req: BunRequest<"/api/auth/me">) {
      const session = await getSession(req);
      if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

      // We don't delete them from hiddenUser table so they stay hidden even if they re-create their account
      await prisma.user.delete({ where: { fluxerId: session.userId } });

      removeLivePlayer(session.userId);
      await destroySession(req); // clears cookies for the user, logging them out
      logger.info(`Deleted account ${session.userId}`);

      return new Response(null, { status: 204 });
    }
  },
}