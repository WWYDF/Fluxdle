import { getUserId } from "@/core/session";
import { getTodaysWordle } from "@/core/upstream";
import { connectLive, disconnectLive, getLivePlayers, publishTyping, subscribeLive } from "@/core/live";
import { WORD_LENGTH } from "@/core/wordle";
import { LiveEvent } from "@/types/live";

export const dynamic = "force-dynamic";

/** Server-Sent Events stream of everyone else's progress on today's puzzle. */
export async function GET(req: Request) {
  const userId = await getUserId();
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const day = (await getTodaysWordle()).days_since_launch;
  const players = await getLivePlayers(day, userId);

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: LiveEvent) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));

      send({ type: "snapshot", players });

      const unsubscribe = subscribeLive((eventDay, playerId, player) => {
        if (eventDay === day && playerId !== userId) send({ type: "player", player });
      });
      // Comment lines keep proxies from closing an idle connection.
      const ping = setInterval(() => controller.enqueue(encoder.encode(": ping\n\n")), 25_000);
      connectLive(userId);

      let closed = false;
      cleanup = () => {
        if (closed) return;
        closed = true;
        unsubscribe();
        clearInterval(ping);
        disconnectLive(userId);
        try {
          controller.close();
        } catch {
          // Already closed by the client.
        }
      };
      req.signal.addEventListener("abort", () => cleanup());
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no", // stop nginx from buffering the stream
    },
  });
}

/** Reports how many letters the current user has typed in their next row. */
export async function POST(req: Request) {
  const userId = await getUserId();
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const { day, typing } = await req.json().catch(() => ({}));
  if (!Number.isInteger(day) || !Number.isInteger(typing) || typing < 0 || typing > WORD_LENGTH) {
    return new Response("Bad request", { status: 400 });
  }

  await publishTyping(day, userId, typing);
  return new Response(null, { status: 204 });
}
