import { useEffect, useState } from "react";

export function useNotes(enabled: boolean) {
  const [saved, setSaved] = useState<string | null>(null); // null until loaded
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    fetch("/api/notes")
      .then((res) => {
        if (!res.ok) throw new Error(`GET /api/notes ${res.status}`);
        return res.json() as Promise<{ content: string | null }>;
      })
      .then(({ content }) => {
        setSaved(content ?? "");
        setDraft(content ?? "");
      })
      .catch(() => setError("Couldn't load your notes."));
  }, [enabled]);

  const dirty = saved !== null && draft !== saved;

  async function save() {
    if (!dirty || saving) return;
    const sent = draft;
    setSaving(true);
    setError(null);

    try {
      const res = await fetch("/api/notes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: sent }),
      });
      if (!res.ok) throw new Error(`PUT /api/notes ${res.status}`);
      const { content } = (await res.json()) as { content: string | null };

      // The server trims, so take its copy, or trailing whitespace would leave the notes looking unsaved.
      // But only if nothing was typed while saving, so those newer edits aren't wiped out.
      setSaved(content ?? "");
      setDraft((current) => (current === sent ? (content ?? "") : current));
    } catch {
      setError("Couldn't save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return { loaded: saved !== null, draft, setDraft, dirty, saving, error, save, maxLength: 2048 };
}