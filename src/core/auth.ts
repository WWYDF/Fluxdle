import type { BunRequest } from "bun";
import { prisma } from "./plugins/prisma";

const COOKIE = "session";
const TTL = 30 * 24 * 60 * 60_000; // 30 days

const hash = (t: string) => new Bun.CryptoHasher("sha256").update(t).digest("hex");

export async function createSession(req: BunRequest, userId: string) {
  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");

  await prisma.session.create({
    data: { hash: hash(token), userId, expiresAt: new Date(Date.now() + TTL) }
  });

  req.cookies.set(COOKIE, token, {
    httpOnly: true,
    secure: Bun.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: TTL / 1000,
  });
}

export async function getSession(req: BunRequest) {
  const token = req.cookies.get(COOKIE);
  if (!token) return null;

  const session = await prisma.session.findUnique({ where: { hash: hash(token) }, include: { user: true } });
  if (!session || session.expiresAt < new Date()) return null;

  return session;
}

export async function destroySession(req: BunRequest) {
  const token = req.cookies.get(COOKIE);
  if (token) await prisma.session.deleteMany({ where: { hash: hash(token) } });
  req.cookies.delete(COOKIE);
}