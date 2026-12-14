import { useEffect, useState, type SubmitEvent } from "react";
import { Modal } from "./Modal";
import { Avatar } from "../Avatar";

type Account = {
  id: string;
  username: string;
  descriminator: string;
  avatarUrl: string | null;
  serverId: string | null;
  createdAt: string;
};

export function AccountModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [account, setAccount] = useState<Account | null>(null);
  const [serverId, setServerId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Fresh copy each time it opens.
  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmingDelete(false);
    setDeleteError(null);
    fetch("/api/auth/me")
      .then((res) => {
        if (!res.ok) throw new Error(`GET /api/auth/me ${res.status}`);
        return res.json() as Promise<Account>;
      })
      .then((a) => {
        setAccount(a);
        setServerId(a.serverId ?? "");
      })
      .catch(() => setError("Couldn't load your account."));
  }, [open]);

  const dirty = account !== null && serverId.trim() !== (account.serverId ?? "");

  async function save(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!dirty || saving) return;
    setSaving(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serverId: serverId.trim() || null }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error ?? "Couldn't save.");

      // The live boards, the guess route's serverId and the page's own serverId are all set at load, so start fresh.
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save.");
      setSaving(false);
    }
  }

  async function deleteAccount() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const res = await fetch("/api/auth/me", { method: "DELETE" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Couldn't delete your account.");
      }

      // The session cookie is gone, so a fresh load comes back logged out.
      window.location.href = "/";
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Couldn't delete your account.");
      setDeleting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Account" size="lg">
      {!account ? (
        <p className="text-sm text-muted">{error ?? "Loading…"}</p>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid gap-6 md:grid-cols-2">
            {/* Left: what you can change */}
            <form onSubmit={save} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-bold">Server ID</span>
                <input
                  value={serverId}
                  onChange={(e) => setServerId(e.target.value)}
                  placeholder={`RMB Server Icon -> "Copy Community ID"`}
                  spellCheck={false}
                  autoComplete="off"
                  className="rounded-lg border border-border bg-transparent px-3 py-2 font-mono text-sm outline-none placeholder:text-muted/60 focus:border-tile-tbd"
                />
                <span className="text-xs text-muted">
                  The registered server your results count towards. Leave empty to unlink.
                </span>
              </label>

              {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

              <button
                type="submit"
                disabled={!dirty || saving}
                className="mt-auto cursor-pointer rounded-full bg-accent px-4 py-2 font-bold text-white transition-colors hover:bg-accent-border disabled:cursor-default disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </form>

            {/* Right: what we know about you. Shown first on mobile, where the columns stack. */}
            <aside className="order-first flex flex-col items-center gap-3 rounded-xl bg-foreground/5 p-4 md:order-last">
              <Avatar src={account.avatarUrl} size={72} />
              <p className="font-bold">
                {account.username}
                <span className="font-normal text-muted">#{account.descriminator}</span>
              </p>

              <dl className="grid w-full grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
                <dt className="text-muted">Fluxer ID</dt>
                <dd className="truncate text-right font-mono">{account.id}</dd>
                <dt className="text-muted">Server ID</dt>
                <dd className="truncate text-right font-mono">{account.serverId ?? "None"}</dd>
                <dt className="text-muted">Registered</dt>
                <dd className="text-right">{new Date(account.createdAt).toLocaleDateString()}</dd>
              </dl>
            </aside>
          </div>

          {/* Danger Zone */}
          <section className="flex flex-col gap-2 border-t border-border pt-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold">Delete Account</p>
                <p className="text-xs text-muted">Removes your games, stats, streaks and notes from Fluxdle.</p>
              </div>
              <button
                type="button"
                onClick={() => (confirmingDelete ? deleteAccount() : setConfirmingDelete(true))}
                disabled={deleting}
                className="shrink-0 cursor-pointer rounded-full border border-red-500/60 px-4 py-2 text-sm font-bold text-red-500 transition-colors hover:bg-red-500/10 disabled:cursor-default disabled:opacity-50"
              >
                {deleting ? "Deleting..." : confirmingDelete ? "Are you sure?" : "Delete account"}
              </button>
            </div>

            {deleteError && <p role="alert" className="text-sm text-red-400">{deleteError}</p>}
          </section>
        </div>
      )}
    </Modal>
  );
}
