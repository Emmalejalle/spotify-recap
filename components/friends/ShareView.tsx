"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AppLink } from "@/components/ui/AppLink";
import { buildCard, encodeCard, FILE_TOP, LINK_TOP } from "@/lib/share/card";
import { useData } from "@/lib/store/DataProvider";
import { DEFAULT_PREFS, loadSharePrefs, saveSharePrefs, type SharePrefs } from "@/lib/store/friends";

const btn = "rounded-full px-5 py-2.5 font-bold transition hover:scale-[1.03] disabled:pointer-events-none disabled:opacity-50";

function Option({ checked, onChange, children, hint }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 py-1">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-4 accent-accent" />
      <span>
        {children}
        {hint && <span className="block text-[13px] text-muted">{hint}</span>}
      </span>
    </label>
  );
}

export function ShareView() {
  const { index: ix, dataset: ds } = useData();
  const [prefs, setPrefs] = useState<SharePrefs | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadSharePrefs().then(setPrefs).catch(() => setPrefs(DEFAULT_PREFS));
  }, []);

  if (!ix || !ds || !prefs) return null;

  const update = (p: Partial<SharePrefs>) => {
    const next = { ...prefs, ...p };
    setPrefs(next);
    setLink(null);
    saveSharePrefs(next).catch(() => {});
  };
  const options = (top: number) => ({ ...prefs, top });

  const makeLink = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const code = await encodeCard(buildCard(ix, options(LINK_TOP)));
      const url = `${window.location.origin}/comparer/#c=${code}`;
      setLink(url);
      try {
        await navigator.clipboard.writeText(url);
        setStatus("Lien copié : envoie-le à tes amis.");
      } catch {
        setStatus("Copie automatique impossible : sélectionne le lien ci-dessous pour le copier.");
      }
    } finally {
      setBusy(false);
    }
  };

  const download = () => {
    const card = buildCard(ix, options(FILE_TOP));
    const blob = new Blob([JSON.stringify(card)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const slug = card.name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "carte";
    a.download = `recap-${slug}.recap.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setStatus("Fichier téléchargé : envoie-le à tes amis (messagerie, e-mail…).");
  };

  return (
    <div className="max-w-3xl">
      <div className="mt-2.5 mb-2 flex flex-wrap items-baseline gap-x-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Partager ta carte</h1>
        <AppLink href="/comparer" className="text-[13px] font-bold text-muted hover:text-text hover:underline">
          Comparer avec tes amis →
        </AppLink>
      </div>
      <p className="mb-5 text-muted">
        Ta carte est un résumé de tes écoutes que tes amis ouvrent dans leur propre Recap pour se comparer à
        toi. Elle ne passe par aucun serveur : tu l’envoies toi-même.
      </p>

      <section className="rounded-panel bg-card p-5">
        <label className="block">
          <span className="text-sm font-bold">Ton pseudo</span>
          <input
            value={prefs.name}
            onChange={(e) => update({ name: e.target.value.slice(0, 40) })}
            placeholder="Comment tes amis te reconnaîtront"
            maxLength={40}
            className="mt-1.5 block w-full rounded border border-transparent bg-elev px-3 py-2.5 outline-none placeholder:text-muted focus:border-dim sm:w-80"
          />
        </label>

        <div className="mt-4">
          <p className="text-sm font-bold">Ce que contient ta carte</p>
          <ul className="mt-1.5 mb-2 list-disc pl-5 text-[13px] text-muted">
            <li>Tes totaux et ton temps d’écoute par année</li>
            <li>Tes top artistes et titres avec leur nombre d’écoutes ({LINK_TOP} par lien, {FILE_TOP} par fichier)</li>
          </ul>
          <Option checked={prefs.habits} onChange={(v) => update({ habits: v })} hint="Répartition par heure et par jour de la semaine, en pourcentages">
            Tes habitudes
          </Option>
          <Option checked={prefs.badges} onChange={(v) => update({ badges: v })} hint="Les paliers obtenus, sans leurs dates">
            Tes badges
          </Option>
          {ds.mode === "extended" && (
            <Option checked={prefs.countries} onChange={(v) => update({ countries: v })} hint="Révèle où tu as écouté de la musique (voyages, déménagement…)">
              Les pays d’écoute
            </Option>
          )}
          <p className="mt-2 text-[13px] text-muted">
            <b className="text-text">Jamais inclus :</b> tes écoutes une par une, leurs dates et heures, ton nom
            Spotify, tes adresses IP, tes appareils.
          </p>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={makeLink} disabled={busy} className={`${btn} bg-accent text-on-accent`}>
            Copier le lien
          </button>
          <button type="button" onClick={download} className={`${btn} border border-dim hover:border-text`}>
            Télécharger le fichier
          </button>
        </div>
        {status && (
          <p className="mt-3 text-[13px] text-accent" role="status">
            {status}
          </p>
        )}
        {link && (
          <input
            readOnly
            value={link}
            onFocus={(e) => e.target.select()}
            aria-label="Lien de ta carte"
            className="mt-2 block w-full truncate rounded bg-elev px-3 py-2 text-xs text-muted outline-none"
          />
        )}
        <p className="mt-3 text-xs text-dim">
          Les données de la carte sont après le « # » du lien : même en l’ouvrant, elles ne sont jamais envoyées
          au serveur du site.
        </p>
      </section>
    </div>
  );
}
