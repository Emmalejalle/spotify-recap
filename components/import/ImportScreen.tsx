"use client";

import { useData } from "@/lib/store/DataProvider";
import { Dropzone } from "./Dropzone";
import { ImportProgress } from "./ImportProgress";

const PRIVACY = [
  "Ton fichier est lu directement dans ton navigateur. Rien n’est envoyé à un serveur.",
  "Aucun outil d’analytics, aucun cookie de suivi, aucun appel à l’API Spotify.",
  "Les adresses IP présentes dans l’export sont supprimées dès la lecture : elles ne sont ni stockées, ni affichées.",
  "Les données restent sur cet appareil (IndexedDB) jusqu’à ce que tu cliques sur « Supprimer mes données ».",
];

const STEPS = [
  "Connecte-toi sur spotify.com et ouvre Compte › Confidentialité.",
  "Coche « Extended streaming history » puis clique sur « Demander les données ».",
  "Confirme la demande depuis l’e-mail reçu. Spotify prépare l’export en 30 jours maximum (souvent moins).",
  "Télécharge my_spotify_data.zip et dépose-le ici, sans le décompresser.",
];

export function ImportScreen({ notice }: { notice?: string }) {
  const { status, progress, error, importFiles, cancelImport } = useData();
  const importing = status === "importing";

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-5 py-10 md:py-16">
      <header className="flex flex-col gap-3">
        <h1 className="text-4xl font-extrabold tracking-tight md:text-5xl">Ton récap d’écoute, en entier.</h1>
        <p className="text-lg text-muted">
          Dépose l’export de ton historique Spotify et explore tout ce que tu as écouté : tops, habitudes,
          années, jour par jour.
        </p>
      </header>

      {notice && <p className="rounded-panel border border-accent bg-card p-4 font-semibold">{notice}</p>}

      {importing && progress ? (
        <ImportProgress progress={progress} onCancel={cancelImport} />
      ) : (
        <Dropzone onFiles={importFiles} disabled={importing} />
      )}

      {error && (
        <div role="alert" className="rounded-panel border border-danger bg-card p-4">
          <p className="font-bold text-danger">Import impossible</p>
          <p className="mt-1 text-muted">{error}</p>
        </div>
      )}

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-panel bg-panel p-5">
          <h2 className="mb-3 text-lg font-bold">🔒 Confidentialité</h2>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-muted">
            {PRIVACY.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-panel bg-panel p-5">
          <h2 className="mb-3 text-lg font-bold">Récupérer ton export</h2>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-muted">
            {STEPS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-dim">
            L’export « Account data » simple fonctionne aussi, en mode limité (dernière année seulement).
          </p>
        </div>
      </section>
    </div>
  );
}
