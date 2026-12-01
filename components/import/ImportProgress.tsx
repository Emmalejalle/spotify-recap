import type { ImportProgress as Progress } from "@/lib/parse/types";

export function ImportProgress({ progress, onCancel }: { progress: Progress; onCancel: () => void }) {
  const pct = Math.round(progress.ratio * 100);
  return (
    <div className="flex flex-col gap-3 rounded-panel bg-card p-6" role="status" aria-live="polite">
      <div className="flex items-baseline justify-between gap-4">
        <p className="truncate font-bold">{progress.label}</p>
        <span className="text-muted tabular-nums">{pct} %</span>
      </div>
      <svg
        viewBox="0 0 100 4"
        preserveAspectRatio="none"
        width="100%"
        height="6"
        className="overflow-hidden rounded-full"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <rect x="0" y="0" width="100" height="4" className="fill-track" />
        <rect x="0" y="0" width={progress.ratio * 100} height="4" className="fill-accent" />
      </svg>
      <p className="text-sm text-dim">Tout se passe dans ton navigateur : rien n’est envoyé sur Internet.</p>
      <button type="button" onClick={onCancel} className="self-start text-sm text-muted underline hover:text-text">
        Annuler
      </button>
    </div>
  );
}
