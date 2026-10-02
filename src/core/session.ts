import { getSession } from "@/core/auth";

/** The signed-in user's Fluxer ID, or null when signed out. */
export async function getUserId(): Promise<string | null> {
  return (await getSession())?.userId ?? null;
}

/** Like getUserId, for server actions that must not run signed out. */
export async function requireUserId(): Promise<string> {
  const userId = await getUserId();
  if (!userId) throw new Error("Not signed in");
  return userId;
}
