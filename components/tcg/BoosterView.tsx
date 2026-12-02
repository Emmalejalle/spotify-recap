"use client";

import { useState } from "react";
import { AppLink } from "@/components/ui/AppLink";
import { Empty } from "@/components/ui/Section";
import { nf } from "@/lib/format";
import { BOOSTER_SIZE, FOR_YOU_SLOTS, LAST_SLOT_ODDS, RARITY_LABELS, RARITY_ODDS } from "@/lib/tcg/booster";
import { collectionStats, WELCOME_BOOSTERS, type OpenedCard } from "@/lib/tcg/collection";
import { useTcg } from "@/lib/tcg/useTcg";
import { TcgHeader } from "./TcgHeader";
import { AlbumCard, RARITY_TEXT } from "./AlbumCard";

const pct = (x: number) => `${x.toLocaleString("fr-FR")} %`;
const btn = "rounded-full px-6 py-3 font-extrabold transition hover:scale-105 disabled:pointer-events-none disabled:opacity-40";

/** Dos de carte (avant révélation). */
function CardBack({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid aspect-[5/7] place-items-center rounded-xl border-[3px] border-accent-dark bg-linear-150 from-accent-dark to-bg transition hover:scale-[1.03]"
    >
      <svg viewBox="0 0 32 32" className="size-12 opacity-80" aria-hidden>
        <rect x="7" y="14" width="3.5" height="11" rx="1.5" className="fill-accent" />
        <rect x="12.5" y="8" width="3.5" height="17" rx="1.5" className="fill-accent" />
        <rect x="18" y="11" width="3.5" height="14" rx="1.5" className="fill-accent" />
        <rect x="23.5" y="17" width="3.5" height="8" rx="1.5" className="fill-accent" />
      </svg>
    </button>
  );
}

export function BoosterView() {
  const tcg = useTcg();
  const [opened, setOpened] = useState<OpenedCard[] | null>(null);
  const [revealed, setRevealed] = useState(0);

  if (tcg.error) return <Empty>Le catalogue d’albums n’a pas pu être chargé : {tcg.error}</Empty>;
  if (!tcg.ready || !tcg.catalog || !tcg.state || !tcg.taste) return <Empty>Chargement du catalogue…</Empty>;
  const { catalog, state, taste } = tcg;
  const stats = collectionStats(state);

  const openOne = () => {
    const cards = tcg.open();
    if (cards) {
      setOpened(cards);
      setRevealed(0);
    }
  };
  const allRevealed = opened !== null && revealed >= opened.length;

  return (
    <>
      <TcgHeader title="Boosters" />

      <section className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-panel bg-linear-to-br from-accent-dark to-card p-5">
        <div>
          <p className="text-xs font-bold tracking-wider text-cover-text/70 uppercase">Boosters disponibles</p>
          <p className="text-4xl font-black tabular-nums">{nf(tcg.available)}</p>
        </div>
        <div>
          <p className="text-xs font-bold tracking-wider text-cover-text/70 uppercase">Fragments</p>
          <p className="text-2xl font-extrabold tabular-nums">✦ {nf(state.fragments)}</p>
        </div>
        <div>
          <p className="text-xs font-bold tracking-wider text-cover-text/70 uppercase">Collection</p>
          <p className="text-2xl font-extrabold tabular-nums">
            {nf(stats.albums)} <span className="text-base font-bold text-cover-text/70">/ {nf(catalog.albums.length)} albums</span>
          </p>
        </div>
        <div className="ml-auto flex flex-wrap gap-3">
          {tcg.dailyAvailable && (
            <button type="button" onClick={tcg.claim} className={`${btn} border border-text`}>
              Récupérer le booster du jour
            </button>
          )}
          <button type="button" onClick={openOne} disabled={tcg.available <= 0 || (opened !== null && !allRevealed)} className={`${btn} bg-accent text-on-accent`}>
            Ouvrir un booster
          </button>
        </div>
      </section>

      {opened && (
        <section className="mt-6" aria-live="polite">
          <div className="mb-3 flex items-center gap-3">
            <h2 className="text-xl font-extrabold">Ton booster</h2>
            {!allRevealed && (
              <button type="button" onClick={() => setRevealed(opened.length)} className="text-[13px] font-bold text-muted hover:text-text hover:underline">
                Tout révéler
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {opened.map((c, k) =>
              k < revealed ? (
                <div key={k} className="animate-pop">
                  <AlbumCard
                    album={catalog.albums[c.album]}
                    rarity={c.rarity}
                    lived={taste.lived.get(c.album)}
                    rank={c.album + 1}
                    footer={
                      <p className={`mt-0.5 text-[10px] font-bold ${c.isNew ? "text-accent" : "text-muted"}`}>
                        {c.isNew ? "Nouvelle !" : `Doublon → ✦ ${c.fragments}`}
                        {c.forYou && <span className="font-normal text-dim"> · pour toi</span>}
                      </p>
                    }
                  />
                </div>
              ) : (
                <CardBack key={k} label={`Révéler la carte ${k + 1}`} onClick={() => setRevealed(k + 1)} />
              ),
            )}
          </div>
        </section>
      )}

      {!opened && tcg.available <= 0 && (
        <p className="mt-6 text-muted">
          Plus de booster pour l’instant. Reviens demain pour le booster du jour, ou débloque des paliers de{" "}
          <AppLink href="/badges" className="font-bold text-text hover:underline">
            badges
          </AppLink>
          .
        </p>
      )}

      <section className="mt-8 grid gap-3.5 lg:grid-cols-2">
        <div className="rounded-panel bg-card p-5 text-[13px] text-muted">
          <h2 className="mb-2 text-[15px] font-bold text-text">Comment gagner des boosters</h2>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            <li>{WELCOME_BOOSTERS} boosters de bienvenue</li>
            <li>1 booster par palier de badge débloqué (tu en as {nf(tcg.badgeTiers)})</li>
            <li>1 booster gratuit par jour</li>
            <li>
              1 à 3 boosters par{" "}
              <AppLink href="/tcg/series" className="font-bold text-text hover:underline">
                série
              </AppLink>{" "}
              complétée{state.bonus > 0 ? ` (déjà ${nf(state.bonus)} gagnés)` : ""}
            </li>
          </ul>
          <p className="mt-2">Aucun achat possible : les boosters ne s’obtiennent qu’en écoutant et en revenant.</p>
        </div>
        <div className="rounded-panel bg-card p-5 text-[13px] text-muted">
          <h2 className="mb-2 text-[15px] font-bold text-text">Probabilités</h2>
          <p>
            {BOOSTER_SIZE} cartes par booster. Chaque carte :{" "}
            {RARITY_LABELS.map((l, k) => (
              <span key={l}>
                {k > 0 && " · "}
                <b className={RARITY_TEXT[k]}>{l}</b> {pct(RARITY_ODDS[k])}
              </span>
            ))}
            .
          </p>
          <p className="mt-1">
            La dernière carte est au moins rare :{" "}
            {RARITY_LABELS.slice(1).map((l, k) => (
              <span key={l}>
                {k > 0 && " · "}
                {l} {pct(LAST_SLOT_ODDS[k + 1])}
              </span>
            ))}
            .
          </p>
          <p className="mt-1">
            {taste.forYou.size > 0
              ? `${FOR_YOU_SLOTS} cartes sur ${BOOSTER_SIZE} viennent des artistes que tu écoutes (${nf(taste.forYou.size)} de leurs albums sont dans le catalogue) ; les autres sont des découvertes`
              : "Aucun de tes artistes n’est dans le catalogue pour l’instant : toutes les cartes sont des découvertes"}{" "}
            parmi {nf(catalog.albums.length)} albums. Les doublons deviennent des fragments ✦, à échanger contre la carte de
            ton choix dans ta collection, ou s’offrent entre amis dans les{" "}
            <AppLink href="/tcg/echange" className="font-bold text-text hover:underline">
              échanges
            </AppLink>
            .
          </p>
        </div>
      </section>
    </>
  );
}
