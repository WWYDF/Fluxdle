import { Modal } from "./Modal";

// newest first
const changelog: { date: string; title: string; items: string[] }[] = [
  {
    date: "December 14, 2026",
    title: "Updates page",
    items: [
      "Added currently opened panel to localStorage so it stays open for next session",
      `Added "Delete Account" button in User Settings`,
      "Added colored border to currently online players",
      `Added "Feedback" button to header for submitting bugs or suggestions`,
      `Tweaked "Changelog" (this) to be slightly wider`,
      "Posted the source code on GitHub! (WWYDF/Fluxdle)"
    ],
  },
  {
    date: "December 8, 2026",
    title: "Updates page",
    items: [
      `Added this "Changelog" Modal`,
      "Fixed site meta title",
      "Tweaked Space key to be shorter",
      "Reduced bottom padding (especially on mobile)",
      "Changed size of notes text (to prevent zooming on iOS)",
    ],
  },
  {
    date: "December 7, 2026",
    title: "Launched v2",
    items: [
      "Now Public on Fluxdle.com",
      "Rewrote App in Bun's Fullstack over NextJS",
      `Moved "Live Players" to new Sidebar`,
      "Added Notes to Sidebar",
      "Added Space key for lining up guesses visually",
      "Switched from WebHooks to Fluxer Bot",
      `Added "Server Stats" tab to Stats Modal`,
      "Many Mobile Improvements",
    ],
  },
  {
    date: "October 2, 2026",
    title: "Launched v1",
    items: ["Started testing v1 in Private"],
  },
];

type UpdatesModalProps = {
  open: boolean;
  onClose: () => void;
};

export function UpdatesModal({ open, onClose }: UpdatesModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="Updates" size="lg">
      <div className="space-y-5">
        {changelog.map(({ date, title, items }) => (
          <section key={`${date}-${title}`}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <h3 className="font-bold">{title}</h3>
              <span className="shrink-0 text-xs text-muted">{date}</span>
            </div>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4 text-sm text-muted">
        <span><a className="hover:text-blue-500 hover:underline" href="https://github.com/WWYDF">WWYDF</a> © {new Date().getFullYear()}</span>
        <span><a className="hover:text-blue-500 hover:underline" href="https://www.nytimes.com/games/wordle/index.html">Wordle</a> © The New York Times</span>
      </div>
    </Modal>
  );
}
