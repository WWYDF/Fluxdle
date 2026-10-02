import { ImageResponse } from "next/og";
import { getReportPlayers, ReportPlayer } from "@/core/report";
import { LetterState, MAX_GUESSES, WORD_LENGTH } from "@/core/wordle";

export const dynamic = "force-dynamic";

// The dark theme from globals.css, since that's how most people will see it in chat.
const COLORS = {
  background: "#121213",
  foreground: "#f8f8f8",
  muted: "#818384",
  empty: "#3a3a3c",
  correct: "#538d4e",
  present: "#b59f3b",
  absent: "#3a3a3c",
};

const TILE = 20;
const GAP = 4;
const BOARD = WORD_LENGTH * TILE + (WORD_LENGTH - 1) * GAP;
const CARD_W = BOARD + 32;
const CARD_H = MAX_GUESSES * TILE + (MAX_GUESSES - 1) * GAP + 48;
const PADDING = 24;
// Always this many columns wide, so the image keeps the same width however many have played.
const COLUMNS = 6;
const WIDTH = PADDING * 2 + COLUMNS * CARD_W + (COLUMNS - 1) * GAP * 2;
// 16:9 at minimum (two rows fit); grows taller past that rather than squashing.
const MIN_HEIGHT = Math.round((WIDTH * 9) / 16);
const AVATAR = 24;

/**
 * Satori can't decode WebP, so ask the CDN for a PNG of the same avatar (animated ones
 * come back as their first frame). Inlined up front so one dead avatar falls back to an
 * initial instead of failing the whole render.
 */
async function loadAvatar(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const png = new URL(url);
    png.pathname = png.pathname.replace(/\.(webp|gif)$/, ".png");
    png.searchParams.set("size", "64");
    const res = await fetch(png, { signal: AbortSignal.timeout(3_000) });
    if (!res.ok) return null;
    return `data:image/png;base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

/** PNG of everyone's board for a day, colours only. Embedded by the webhook in core/report. */
export async function GET(_req: Request, { params }: { params: Promise<{ day: string }> }) {
  const day = Number((await params).day);
  if (!Number.isInteger(day)) return new Response("Bad request", { status: 400 });

  const players = await getReportPlayers(day);
  const avatars = await Promise.all(players.map((p) => loadAvatar(p.avatarUrl)));
  const rows = Math.max(1, Math.ceil(players.length / COLUMNS));

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignContent: "center",
          gap: GAP * 2,
          padding: PADDING,
          width: "100%",
          height: "100%",
          backgroundColor: COLORS.background,
          color: COLORS.foreground,
        }}
      >
        {players.length === 0 ? (
          <div style={{ display: "flex", margin: "auto", color: COLORS.muted, fontSize: 18 }}>
            Nobody has played yet
          </div>
        ) : (
          players.map((p, i) => <Card key={p.username} player={p} avatar={avatars[i]} />)
        )}
      </div>
    ),
    {
      width: WIDTH,
      height: Math.max(MIN_HEIGHT, PADDING * 2 + rows * CARD_H + (rows - 1) * GAP * 2),
      headers: { "Cache-Control": "no-store" },
    },
  );
}

function Card({ player, avatar }: { player: ReportPlayer; avatar: string | null }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        width: CARD_W,
        height: CARD_H,
        paddingTop: 8,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
        {avatar ? (
          <img src={avatar} width={AVATAR} height={AVATAR} style={{ borderRadius: AVATAR / 2 }} />
        ) : (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: AVATAR,
              height: AVATAR,
              borderRadius: AVATAR / 2,
              backgroundColor: COLORS.empty,
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            {player.username[0].toUpperCase()}
          </div>
        )}
        <div
          style={{
            display: "flex",
            maxWidth: CARD_W - 8 - AVATAR - 6,
            overflow: "hidden",
            fontSize: 15,
            fontWeight: 700,
          }}
        >
          {player.username}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: GAP }}>
        {Array.from({ length: MAX_GUESSES }, (_, r) => (
          <div key={r} style={{ display: "flex", gap: GAP }}>
            {Array.from({ length: WORD_LENGTH }, (_, c) => (
              <Square key={c} state={player.rows[r]?.[c]} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function Square({ state }: { state?: LetterState }) {
  return (
    <div
      style={{
        width: TILE,
        height: TILE,
        backgroundColor: state ? COLORS[state] : "transparent",
        border: state ? "none" : `1px solid ${COLORS.empty}`,
      }}
    />
  );
}
