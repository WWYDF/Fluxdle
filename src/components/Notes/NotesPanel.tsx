import { AnimatePresence, motion } from "framer-motion";
import type { useNotes } from "@/core/hooks/useNotes";

type NotesPanelProps = ReturnType<typeof useNotes>;

export function NotesPanel({ loaded, draft, setDraft, dirty, saving, error, save, maxLength }: NotesPanelProps) {
  if (!loaded) return <p className="text-sm text-muted">{error ?? "Loading…"}</p>;

  return (
    // min-h-64 gives it height inside the mobile modal; on desktop flex-1 fills the panel.
    <div className="flex min-h-64 flex-1 flex-col gap-3">
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          // Ctrl/Cmd+S saves instead of opening the browser's "Save page" dialog.
          if ((e.ctrlKey || e.metaKey) && e.key === "s") {
            e.preventDefault();
            void save();
          }
        }}
        maxLength={maxLength}
        placeholder="Favorite openers..."
        aria-label="Notes"
        className="min-h-0 flex-1 resize-none rounded-lg bg-transparent p-3 text-base md:text-sm outline-none placeholder:text-muted"
      />

      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

      {/* Only there while there are unsaved edits. */}
      <AnimatePresence initial={false}>
        {dirty && (
          <motion.button
            key="save"
            type="button"
            onClick={save}
            disabled={saving}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="shrink-0 cursor-pointer rounded-lg bg-correct px-4 py-2 font-bold text-white disabled:cursor-default disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save"}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}