"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { formatDistanceToNow, parseISO } from "date-fns";
import { ShareNetworkIcon } from "@phosphor-icons/react";
import { type GameStatus } from "@/core/wordle";
import { Modal } from "@/components/Modals/Modal";
import { Countdown } from "@/components/Countdown";
import type { GlobalStats, Stats } from "@/core/functions/stats";
import { Tabs } from "../UI/Tabs";

type Tab = "personal" | "server" | "global";

const TABS: { id: Tab; label: string }[] = [
  { id: "personal", label: "Personal Stats" },
  { id: "server", label: "Server Stats" },
  { id: "global", label: "Global Stats" },
];

type StatsModalProps = {
  open: boolean;
  onClose: () => void;
  stats: Stats;
  globalStats: GlobalStats;
  /** Null when the user isn't linked to a server. */
  serverStats: GlobalStats | null;
  status: GameStatus;
  /** Number of guesses used today, highlighted in the distribution when won. */
  guessCount: number;
  onShare: () => void;
};

export function StatsModal({
  open,
  onClose,
  stats,
  serverStats,
  globalStats,
  status,
  guessCount,
  onShare,
}: StatsModalProps) {
  const [tab, setTab] = useState<Tab>("personal");
  // Slide in from whichever side the new tab is on.
  const index = TABS.findIndex((t) => t.id === tab);
  const prevIndex = useRef(index);
  const direction = index >= prevIndex.current ? 1 : -1;

  useEffect(() => {
    prevIndex.current = index;
  }, [index]);

  return (
    <Modal open={open} onClose={onClose} title="Statistics">
      <Tabs tabs={TABS} active={tab} onChange={setTab} />

      <motion.div
        key={tab}
        role="tabpanel"
        initial={{ opacity: 0, x: 12 * direction }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.2 }}
      >
        {tab === "personal" && <PersonalStats stats={stats} status={status} guessCount={guessCount} />}
        {tab === "server" &&
          (serverStats ? (
            <GroupStatsPanel stats={serverStats} status={status} guessCount={guessCount} />
          ) : (
            <p className="mb-6 text-center text-sm text-muted">
              You're not linked to a server. Join through a server's link, or set one in Account.
            </p>
          ))}
        {tab === "global" && <GroupStatsPanel stats={globalStats} status={status} guessCount={guessCount} />}
      </motion.div>

      {status !== "playing" && (
        <div className="flex items-center justify-between gap-4 border-t border-border pt-5">
          <div className="flex flex-col">
            <span className="text-xs font-bold uppercase tracking-wide">Next Wordle</span>
            <Countdown />
          </div>
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            onClick={onShare}
            className="flex cursor-pointer items-center gap-2 rounded-full bg-correct px-6 py-3 font-bold text-white"
          >
            Share
            <ShareNetworkIcon size={20} weight="bold" />
          </motion.button>
        </div>
      )}
    </Modal>
  );
}

function StatGrid({ items, columns }: { items: { label: string; value: number }[]; columns: number }) {
  return (
    <dl
      className="mb-6 grid gap-x-2 gap-y-4 text-center"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {items.map(({ label, value }) => (
        <div key={label} className="flex flex-col-reverse">
          <dt className="text-xs leading-tight">{label}</dt>
          <dd className="text-3xl font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function PersonalStats({
  stats,
  status,
  guessCount,
}: {
  stats: Stats;
  status: GameStatus;
  guessCount: number;
}) {
  const winPercent = stats.played ? Math.round((stats.wins / stats.played) * 100) : 0;

  // One bar per winning guess count, plus X for games that weren't solved.
  const bars = [
    ...stats.distribution.map((count, i) => ({
      label: String(i + 1),
      count,
      isToday: status === "won" && guessCount === i + 1,
    })),
    { label: "X", count: stats.played - stats.wins, isToday: status === "lost" },
  ];
  const maxCount = Math.max(1, ...bars.map((bar) => bar.count));

  return (
    <>
      <StatGrid
        columns={4}
        items={[
          { label: "Played", value: stats.played },
          { label: "Win %", value: winPercent },
          { label: "Current Streak", value: stats.currentStreak },
          { label: "Max Streak", value: stats.maxStreak },
        ]}
      />

      <DistributionBars
        title="Guess Distribution"
        distribution={stats.distribution}
        lost={stats.played - stats.wins}
        status={status}
        guessCount={guessCount}
      />
    </>
  );
}

function GroupStatsPanel({ stats, status, guessCount }: { stats: GlobalStats; status: GameStatus; guessCount: number }) {
  const finishedToday = stats.today.lost + stats.today.distribution.reduce((sum, n) => sum + n, 0);

  return (
    <>
      <StatGrid
        columns={3}
        items={[
          { label: "Games Played", value: stats.gamesPlayed },
          { label: "Win %", value: stats.winRate },
          { label: "Days Played", value: stats.daysPlayed },
          { label: "Day Streak", value: stats.streak },
          { label: "Best Day Streak", value: stats.bestStreak },
        ]}
      />

      {finishedToday > 0 ? (
        <DistributionBars
          title={`Today's Guesses (${finishedToday})`}
          distribution={stats.today.distribution}
          lost={stats.today.lost}
          status={status}
          guessCount={guessCount}
        />
      ) : (
        <p className="mb-6 text-center text-sm text-muted">Nobody has finished today's puzzle yet.</p>
      )}

      <p className="mb-6 text-center text-sm text-muted">
        {stats.lastPlayed
          ? `Last game finished ${formatDistanceToNow(parseISO(stats.lastPlayed), { addSuffix: true })}`
          : "Nobody has finished a game yet"}
      </p>
    </>
  );
}

function DistributionBars({
  title,
  distribution,
  lost,
  status,
  guessCount,
}: {
  title: string;
  distribution: number[];
  lost: number;
  status: GameStatus;
  guessCount: number;
}) {
  // One bar per winning guess count, plus X for games that weren't solved. Your own result today is green.
  const bars = [
    ...distribution.map((count, i) => ({
      label: String(i + 1),
      count,
      isToday: status === "won" && guessCount === i + 1,
    })),
    { label: "X", count: lost, isToday: status === "lost" },
  ];
  const maxCount = Math.max(1, ...bars.map((bar) => bar.count));

  return (
    <>
      <h3 className="mb-2 font-bold uppercase tracking-wide">{title}</h3>
      <div className="mb-6 space-y-1">
        {bars.map(({ label, count, isToday }, i) => (
          <div key={label} className="flex items-center gap-2 text-sm">
            <span className="w-3 font-semibold tabular-nums">{label}</span>
            <motion.div
              className={`flex min-w-7 justify-end px-2 py-0.5 font-bold text-white ${isToday ? "bg-correct" : "bg-absent"}`}
              initial={{ width: "0%" }}
              animate={{ width: `${(count / maxCount) * 100}%` }}
              transition={{ duration: 0.5, delay: 0.1 + i * 0.05, ease: "easeOut" }}
            >
              {count}
            </motion.div>
          </div>
        ))}
      </div>
    </>
  );
}