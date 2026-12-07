import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { type LetterState, MAX_GUESSES, WORD_LENGTH } from "@/core/wordle";
import type { ReportCardPlayer } from "../functions/reportCard";

// $atorizoom needs real font data. Use .woff, not .woff2, because satori can't read woff2.
// Loaded once at startup, not on every render.
const fontDir = "node_modules/@fontsource/inter/files";
const FONTS = [
  { name: "Inter", weight: 400, style: "normal", data: await Bun.file(`${fontDir}/inter-latin-400-normal.woff`).arrayBuffer() },
  { name: "Inter", weight: 700, style: "normal", data: await Bun.file(`${fontDir}/inter-latin-700-normal.woff`).arrayBuffer() },
] as const;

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

// Fixed 16:9 canvas; the boards scale to fill it however many people have played.
const WIDTH = 1280;
const HEIGHT = 720;
const PADDING = 32;
const MAX_TILE = 120;
/** A layout with more columns has to give tiles this much bigger to win, so rows fill up before getting long. */
const WIDER_BIAS = 1.1;

/** Every size in a card, derived from the tile size so a card scales as one piece. */
function getSizes(tile: number) {
  const gap = Math.max(2, Math.round(tile / 5));
  const pad = Math.round(tile * 0.4);
  const avatar = Math.round(tile * 1.2);
  const border = Math.max(1, Math.round(tile / 30));
  // Squares draw their border outside `tile`, so each one really takes up this much room.
  const cell = tile + border * 2;
  const boardW = WORD_LENGTH * cell + (WORD_LENGTH - 1) * gap;
  const boardH = MAX_GUESSES * cell + (MAX_GUESSES - 1) * gap;
  return {
    tile,
    gap,
    pad,
    avatar,
    font: Math.round(tile * 0.6),
    border,
    cardW: boardW + pad * 2,
    cardH: pad * 3 + avatar + boardH,
  };
}

type Sizes = ReturnType<typeof getSizes>;

/** Tries every column count and keeps the one with the biggest tiles that still fit the canvas. */
function getLayout(count: number): { columns: number; sizes: Sizes } {
  let best = { columns: 1, sizes: getSizes(1) };

  for (let columns = 1; columns <= Math.max(1, count); columns++) {
    const rows = Math.ceil(count / columns);
    let tile = MAX_TILE;
    let sizes = getSizes(tile);
    while (tile > 1 && (sizes.cardW * columns > WIDTH - PADDING * 2 || sizes.cardH * rows > HEIGHT - PADDING * 2)) {
      sizes = getSizes(--tile);
    }
    if (tile > best.sizes.tile * WIDER_BIAS) best = { columns, sizes };
  }

  return best;
}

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
    png.searchParams.set("size", "128");
    const res = await fetch(png, { signal: AbortSignal.timeout(3_000) });
    if (!res.ok) return null;
    return `data:image/png;base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

/** PNG of everyone's board for a day, colours only. */
export async function renderReportCard(players: ReportCardPlayer[]): Promise<Buffer> {
  const avatars = await Promise.all(players.map((p) => loadAvatar(p.avatarUrl)));
  const { columns, sizes } = getLayout(players.length);

  // 1. JSX -> SVG
  const svg = await satori(
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        backgroundColor: COLORS.background,
        color: COLORS.foreground,
        fontFamily: "Inter",
      }}
    >
      {players.length === 0 ? (
        <div style={{ display: "flex", color: COLORS.muted, fontSize: 32 }}>Nobody has played yet</div>
      ) : (
        // Exactly `columns` cards wide so it wraps where the layout expects; a short last row is centred.
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", width: columns * sizes.cardW }}>
          {players.map((p, i) => (
            <Card key={p.username} player={p} avatar={avatars[i]} sizes={sizes} />
          ))}
        </div>
      )}
    </div>,
    { width: WIDTH, height: HEIGHT, fonts: [...FONTS] },
  );

  // 2. SVG -> PNG
  return Buffer.from(new Resvg(svg).render().asPng());
}

function Card({ player, avatar, sizes }: { player: ReportCardPlayer; avatar: string | null | undefined; sizes: Sizes }) {
  const { pad, gap, avatar: size } = sizes;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        width: sizes.cardW,
        height: sizes.cardH,
        padding: pad,
        // cardW / cardH already include the padding; without this satori adds it on top and the cards wrap.
        boxSizing: "border-box",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: pad, marginBottom: pad, height: size }}>
        {avatar ? (
          <img src={avatar} width={size} height={size} style={{ borderRadius: size / 2 }} />
        ) : (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: COLORS.empty,
              fontSize: Math.round(size * 0.55),
              fontWeight: 700,
            }}
          >
            {player.username.charAt(0).toUpperCase()}
          </div>
        )}
        <div
          style={{
            display: "flex",
            maxWidth: sizes.cardW - pad * 3 - size,
            overflow: "hidden",
            whiteSpace: "nowrap",
            fontSize: sizes.font,
            fontWeight: 700,
          }}
        >
          {player.username}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap }}>
        {Array.from({ length: MAX_GUESSES }, (_, r) => (
          <div key={r} style={{ display: "flex", gap }}>
            {Array.from({ length: WORD_LENGTH }, (_, c) => (
              <Square key={c} state={player.rows[r]?.[c]} sizes={sizes} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function Square({ state, sizes }: { state?: LetterState; sizes: Sizes }) {
  return (
    <div
      style={{
        width: sizes.tile,
        height: sizes.tile,
        backgroundColor: state ? COLORS[state] : "transparent",
        // Every square gets the same border so they all end up the same size; on filled squares it matches the fill.
        border: `${sizes.border}px solid ${state ? COLORS[state] : COLORS.empty}`,
      }}
    />
  );
}