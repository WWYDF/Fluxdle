import { useState } from "react";

/** Players whose boards you've chosen to blur. Updates instantly, and undoes itself if saving fails. */
export function useHiddenUsers(initial: string[]) {
  const [hidden, setHidden] = useState(() => new Set(initial));

  function toggle(userId: string) {
    const hide = !hidden.has(userId);
    const apply = (on: boolean) =>
      setHidden((current) => {
        const next = new Set(current);
        if (on) next.add(userId);
        else next.delete(userId);
        return next;
      });

    apply(hide);
    fetch(`/api/hidden/${encodeURIComponent(userId)}`, { method: hide ? "PUT" : "DELETE" })
      .then((res) => {
        if (!res.ok) throw new Error(`${hide ? "PUT" : "DELETE"} /api/hidden ${res.status}`);
      })
      .catch(() => apply(!hide));
  }

  return { hidden, toggle };
}