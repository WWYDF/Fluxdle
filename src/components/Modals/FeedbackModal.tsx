import { useEffect, useState, type SubmitEvent } from "react";
import { motion } from "framer-motion";
import { Modal } from "./Modal";
import { Tabs } from "../UI/Tabs";

type FeedbackType = "bug" | "suggestion";

const TABS: { id: FeedbackType; label: string }[] = [
  { id: "bug", label: "Bugs" },
  { id: "suggestion", label: "Suggestions" },
];

// Keep in step with SubmitFeedbackSchema in src/api/schemas.ts.
const SUBJECT_MAX = 128;
const CONTENT_MAX = 4000;

const COPY: Record<FeedbackType, { intro: string; checklist?: string[]; subject: string; content: string }> = {
  bug: {
    intro: "Something broken or behaving oddly? The more detail, the faster it gets fixed. Please include:",
    checklist: [
      "What you were doing when it happened",
      "What you expected, and what happened instead",
      "Steps to make it happen again, if you can",
      "Your device and browser (e.g. iPhone 15, Safari)",
    ],
    subject: "Short summary, e.g. \"Keyboard stops working after a guess\"",
    content: "1. Opened the game\n2. Typed a guess and pressed Enter\n3. ...\n\nExpected: ...\nWhat happened: ...",
  },
  suggestion: {
    intro: "Got an idea to make the game better? Tell us what you'd like to see and why it would help.",
    subject: "Your idea in a few words",
    content: "Describe the idea, and what it would make easier or more fun.",
  },
};

type Draft = { subject: string; content: string };
const EMPTY: Draft = { subject: "", content: "" };

type FeedbackModalProps = {
  open: boolean;
  onClose: () => void;
  /** Called after a successful submit, e.g. to show a toast. The modal closes itself. */
  onSent: () => void;
};

export function FeedbackModal({ open, onClose, onSent }: FeedbackModalProps) {
  const [tab, setTab] = useState<FeedbackType>("bug");
  // One draft per tab, so switching tabs doesn't throw away what you typed.
  const [drafts, setDrafts] = useState<Record<FeedbackType, Draft>>({ bug: EMPTY, suggestion: EMPTY });
  const [credit, setCredit] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  const draft = drafts[tab];
  const copy = COPY[tab];
  const canSend = draft.subject.trim() !== "" && draft.content.trim() !== "" && !sending;

  const edit = (changes: Partial<Draft>) => setDrafts((d) => ({ ...d, [tab]: { ...d[tab], ...changes } }));

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSend) return;
    setSending(true);
    setError(null);

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // The API and the Prisma FeedbackType enum use BUG / SUGGESTION.
        body: JSON.stringify({ type: tab.toUpperCase(), subject: draft.subject.trim(), content: draft.content.trim(), credit }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Couldn't send your feedback.");
      }

      setDrafts((d) => ({ ...d, [tab]: EMPTY }));
      onSent();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send your feedback.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Feedback">
      <Tabs tabs={TABS} active={tab} onChange={(t) => { setTab(t); setError(null); }} />

      <motion.form
        key={tab}
        role="tabpanel"
        onSubmit={submit}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
        className="flex flex-col gap-4"
      >
        <div className="text-sm text-muted">
          <p>{copy.intro}</p>
          {copy.checklist && (
            <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
              {copy.checklist.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-bold">Subject</span>
          <input
            value={draft.subject}
            onChange={(e) => edit({ subject: e.target.value })}
            placeholder={copy.subject}
            maxLength={SUBJECT_MAX}
            className="rounded-lg border border-border bg-transparent px-3 py-2 text-base outline-none placeholder:text-muted/60 focus:border-tile-tbd md:text-sm"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="flex items-baseline justify-between text-sm font-bold">
            Details
            <span className="text-xs font-normal tabular-nums text-muted">
              {draft.content.length}/{CONTENT_MAX}
            </span>
          </span>
          {/* text-base on mobile stops iOS zooming in on focus. */}
          <textarea
            value={draft.content}
            onChange={(e) => edit({ content: e.target.value })}
            placeholder={copy.content}
            maxLength={CONTENT_MAX}
            rows={7}
            className="resize-y rounded-lg border border-border bg-transparent px-3 py-2 text-base outline-none placeholder:text-muted/60 focus:border-tile-tbd md:text-sm"
          />
        </label>

        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={credit}
            onChange={(e) => setCredit(e.target.checked)}
            className="size-4 cursor-pointer accent-accent"
          />
          Credit me by username if this gets used
        </label>

        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={!canSend}
          className="cursor-pointer rounded-full bg-accent px-4 py-2 font-bold text-white transition-colors hover:bg-accent-border disabled:cursor-default disabled:opacity-50"
        >
          {sending ? "Sending..." : tab === "bug" ? "Send bug report" : "Send suggestion"}
        </button>
      </motion.form>
    </Modal>
  );
}
