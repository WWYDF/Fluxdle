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
const CARD_H = MAX_GUESSES * TILE + (MAX_GUESSES - 1) * GAP + 64;
const PADDING = 24;
const MAX_COLUMNS = 6;

/** PNG of everyone's board for a day, colours only. Embedded by the webhook in core/report. */
export async function GET(_req: Request, { params }: { params: Promise<{ day: string }> }) {
  const day = Number((await params).day);
  if (!Number.isInteger(day)) return new Response("Bad request", { status: 400 });

  const players = await getReportPlayers(day);
  const columns = Math.max(1, Math.min(players.length, MAX_COLUMNS));
  const rows = Math.max(1, Math.ceil(players.length / columns));

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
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
          players.map((p) => <Card key={p.username} player={p} />)
        )}
      </div>
    ),
    {
      width: PADDING * 2 + columns * CARD_W + (columns - 1) * GAP * 2,
      height: PADDING * 2 + rows * CARD_H + (rows - 1) * GAP * 2,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

function Card({ player }: { player: ReportPlayer }) {
  const tries = player.finished && !player.won ? "X" : player.rows.length;
  const score = `${tries}/${MAX_GUESSES}${player.finished ? "" : "…"}`;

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
      <div
        style={{
          display: "flex",
          maxWidth: CARD_W - 8,
          overflow: "hidden",
          fontSize: 15,
          fontWeight: 700,
          marginBottom: 8,
        }}
      >
        {player.username}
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
      <div style={{ display: "flex", marginTop: 8, fontSize: 13, color: COLORS.muted }}>{score}</div>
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
        border: state ? "none" : `2px solid ${COLORS.empty}`,
      }}
    />
  );
}
