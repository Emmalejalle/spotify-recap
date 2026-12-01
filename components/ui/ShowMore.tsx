import { nf } from "@/lib/format";

/** Bouton « Afficher plus » (pagination incrémentale des longues listes). */
export function ShowMore({ shown, total, onMore }: { shown: number; total: number; onMore: () => void }) {
  if (shown >= total) return null;
  return (
    <div className="mt-4 text-center">
      <button
        type="button"
        onClick={onMore}
        className="rounded-full border border-dim px-6 py-2.5 font-bold transition hover:scale-[1.03] hover:border-text"
      >
        Afficher plus ({nf(total - shown)} restants)
      </button>
    </div>
  );
}
