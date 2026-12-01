"use client";

import { BasicExportNotice } from "@/components/import/BasicExportNotice";
import { ImportScreen } from "@/components/import/ImportScreen";
import { fmtDate, fmtDuration, nf } from "@/lib/format";
import { useData } from "@/lib/store/DataProvider";

export default function HomePage() {
  const { status, dataset: ds, summary, persistFailed, clear } = useData();

  if (status === "loading") {
    return <p className="p-10 text-center text-muted">Chargement…</p>;
  }
  if (status !== "ready" || !ds) return <ImportScreen />;

  // Écran provisoire : remplacé par l'accueil récap à l'étape suivante.
  const n = ds.ts.length;
  let total = 0;
  for (let i = 0; i < n; i++) total += ds.ms[i];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-5 py-10">
      <h1 className="text-3xl font-extrabold">Import terminé</h1>
      {ds.mode === "basic" && <BasicExportNotice />}
      <dl className="grid grid-cols-2 gap-4 rounded-panel bg-card p-5 md:grid-cols-3">
        <Stat label="Streams" value={nf(n)} />
        <Stat label="Temps d’écoute" value={fmtDuration(total)} />
        <Stat label="Titres" value={nf(ds.tracks.length)} />
        <Stat label="Artistes" value={nf(ds.artists.length)} />
        <Stat label="Épisodes" value={nf(ds.episodes.length)} />
        <Stat label="Période" value={`${fmtDate(ds.ts[0])} → ${fmtDate(ds.ts[n - 1])}`} />
      </dl>
      {summary && (
        <p className="text-sm text-dim">
          {summary.files} fichier(s) lus, {summary.ignoredFiles} ignoré(s), {nf(summary.duplicates)} doublon(s)
          fusionné(s), {nf(summary.skippedRecords)} entrée(s) hors périmètre (livres audio, entrées vides).
        </p>
      )}
      {persistFailed && (
        <p className="text-sm text-danger">
          Les données n’ont pas pu être enregistrées dans ce navigateur (navigation privée ?) : il faudra
          re-déposer le fichier au prochain chargement.
        </p>
      )}
      <button
        type="button"
        onClick={clear}
        className="self-start rounded-full border border-line px-5 py-2 font-bold hover:border-text"
      >
        Supprimer mes données
      </button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-lg font-bold">{value}</dd>
    </div>
  );
}
