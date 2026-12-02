"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AppLink } from "@/components/ui/AppLink";
import { Empty } from "@/components/ui/Section";
import { nf } from "@/lib/format";
import { BOOSTER_SIZE, FOR_YOU_SLOTS, LAST_SLOT_ODDS, RARITY_LABELS, RARITY_ODDS, VECU_ODDS } from "@/lib/tcg/booster";
import { collectionStats, WELCOME_BOOSTERS, type OpenedCard } from "@/lib/tcg/collection";
import { coverUrl } from "@/lib/tcg/covers";
import type { Catalog } from "@/lib/tcg/catalog";
import type { Taste } from "@/lib/tcg/match";
import { useTcg } from "@/lib/tcg/useTcg";
import { TcgHeader } from "./TcgHeader";
import { AlbumCard, RARITY_BG, RARITY_TEXT } from "./AlbumCard";

const pct = (x: number) => `${x.toLocaleString("fr-FR")} %`;
const btn = "rounded-full px-6 py-3 font-extrabold transition hover:scale-105 disabled:pointer-events-none disabled:opacity-40";

const DEAL_DELAY = [
  "[animation-delay:0ms]",
  "[animation-delay:120ms]",
  "[animation-delay:240ms]",
  "[animation-delay:360ms]",
  "[animation-delay:480ms]",
] as const;
/** Lueur du dos des cartes épiques et légendaires : on devine qu'il y a quelque chose. */
const TEASE_GLOW = ["", "", "shadow-[0_0_18px_2px_var(--color-epic)] animate-tease", "shadow-[0_0_22px_4px_var(--color-gold)] animate-tease"];
const TEAR_MS = 1250;
/** Délai avant que la carte qui arrive se retourne toute seule (le temps de la voir se poser). */
const AUTO_FLIP_MS = 450;
/** Cartes restantes empilées derrière celle qu'on regarde. */
const STACK = ["translate-x-2 translate-y-2 rotate-3", "translate-x-4 translate-y-3 -rotate-2", "translate-x-5 translate-y-5 rotate-6"];

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Logo({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect x="7" y="14" width="3.5" height="11" rx="1.5" className="fill-accent" />
      <rect x="12.5" y="8" width="3.5" height="17" rx="1.5" className="fill-accent" />
      <rect x="18" y="11" width="3.5" height="14" rx="1.5" className="fill-accent" />
      <rect x="23.5" y="17" width="3.5" height="8" rx="1.5" className="fill-accent" />
    </svg>
  );
}

/** Le paquet scellé : il flotte, puis tremble et se déchire quand on clique. */
function Pack({ tearing, onOpen }: { tearing: boolean; onOpen: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 py-4">
      <button
        type="button"
        onClick={onOpen}
        disabled={tearing}
        aria-label="Déchirer le booster"
        className={`relative w-48 sm:w-56 ${tearing ? "animate-pack-shake" : "animate-pack-float hover:scale-105"} transition-transform`}
      >
        {/* Bande du haut, qui part quand on déchire */}
        <svg viewBox="0 0 200 26" className={`relative z-10 block w-full ${tearing ? "animate-pack-tear" : ""}`} aria-hidden>
          <path d="M0 0 H200 V18 L190 26 L180 18 L170 26 L160 18 L150 26 L140 18 L130 26 L120 18 L110 26 L100 18 L90 26 L80 18 L70 26 L60 18 L50 26 L40 18 L30 26 L20 18 L10 26 L0 18 Z" className="fill-accent" />
          <rect y="6" width="200" height="3" className="fill-accent-dark" />
        </svg>
        {/* Corps du paquet */}
        <div className={`-mt-2 ${tearing ? "animate-pack-drop" : ""}`}>
          <div className="relative overflow-hidden rounded-b-xl border-2 border-t-0 border-accent bg-linear-160 from-accent-dark via-card to-bg">
            <svg viewBox="0 0 200 280" className="block w-full" aria-hidden>
              {Array.from({ length: 14 }, (_, k) => (
                <rect key={k} x={-60 + k * 24} y="-40" width="8" height="380" transform="rotate(25 100 140)" className="fill-text/5" />
              ))}
              <circle cx="100" cy="118" r="54" className="fill-bg/60" />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center">
              <Logo className="mb-7 size-20" />
              <p className="text-2xl font-black tracking-[0.3em] text-text">RECAP</p>
              <p className="text-[11px] font-bold tracking-[0.4em] text-accent">BOOSTER</p>
              <p className="mt-3 text-[11px] text-muted">{BOOSTER_SIZE} cartes d’albums</p>
            </div>
            <div className="holo-sheen pointer-events-none absolute inset-0 animate-holo" aria-hidden />
          </div>
        </div>
      </button>
      <p className="text-sm font-bold text-muted" aria-live="polite">
        {tearing ? "Ouverture…" : "Clique sur le booster pour le déchirer"}
      </p>
    </div>
  );
}

/** Carte distribuée face cachée, qui se retourne en 3D. */
function FlipCard({
  card,
  k,
  flipped,
  onFlip,
  onNext,
  children,
}: {
  card: OpenedCard;
  k: number;
  flipped: boolean;
  onFlip: () => void;
  onNext?: () => void;
  children: ReactNode;
}) {
  return (
    <div className={`relative animate-deal perspective-[1200px] ${DEAL_DELAY[k]}`}>
      {flipped && card.rarity > 0 && (
        <span className={`pointer-events-none absolute -inset-3 animate-burst rounded-3xl blur-xl ${RARITY_BG[card.rarity]}`} aria-hidden />
      )}
      <div className={`relative transition-transform duration-700 transform-3d motion-reduce:transition-none ${flipped ? "rotate-y-180" : ""}`}>
        <div className={`h-full rotate-y-180 backface-hidden ${flipped && onNext ? "cursor-pointer" : ""}`} aria-hidden={!flipped} onClick={flipped ? onNext : undefined}>
          {children}
        </div>
        <button
          type="button"
          onClick={onFlip}
          disabled={flipped}
          tabIndex={flipped ? -1 : 0}
          aria-hidden={flipped}
          aria-label={`Retourner la carte ${k + 1}`}
          className={`absolute inset-0 grid place-items-center rounded-xl border-[3px] border-accent-dark bg-linear-150 from-accent-dark to-bg backface-hidden ${flipped ? "" : `hover:-translate-y-1 ${TEASE_GLOW[card.rarity]}`}`}
        >
          <Logo className="size-12 opacity-80" />
        </button>
      </div>
    </div>
  );
}

function BoosterCard({ card: c, catalog, taste }: { card: OpenedCard; catalog: Catalog; taste: Taste }) {
  return (
    <AlbumCard
      album={catalog.albums[c.album]}
      rarity={c.rarity}
      lived={c.vecu ? taste.lived.get(c.album) : undefined}
      rank={c.album + 1}
      footer={
        <p className={`mt-0.5 text-[10px] font-bold ${c.isNew ? "text-accent" : "text-muted"}`}>
          {c.isNew ? (c.vecu ? "Nouvelle version Vécu !" : "Nouvelle !") : `Doublon → ✦ ${c.fragments}`}
          {c.forYou && <span className="font-normal text-dim"> · pour toi</span>}
        </p>
      }
    />
  );
}

export function BoosterView() {
  const tcg = useTcg();
  const [opened, setOpened] = useState<OpenedCard[] | null>(null);
  const [phase, setPhase] = useState<"sealed" | "tearing" | "reveal" | "summary">("sealed");
  const [current, setCurrent] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, reducedMotion() ? 0 : ms));
  };

  if (tcg.error) return <Empty>Le catalogue d’albums n’a pas pu être chargé : {tcg.error}</Empty>;
  if (!tcg.ready || !tcg.catalog || !tcg.state || !tcg.taste) return <Empty>Chargement du catalogue…</Empty>;
  const { catalog, state, taste } = tcg;
  const stats = collectionStats(state);

  const openOne = () => {
    const cards = tcg.open();
    if (cards) {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
      setOpened(cards);
      setCurrent(0);
      setFlipped(false);
      // Pochettes préchargées pendant l'animation du paquet, pour qu'elles soient prêtes au retournement.
      if (tcg.catalog) for (const c of cards) new Image().src = coverUrl(tcg.catalog.albums[c.album].mbid);
      setPhase("sealed");
    }
  };
  const tear = () => {
    setPhase("tearing");
    later(() => setPhase("reveal"), TEAR_MS);
    later(() => setFlipped(true), TEAR_MS + AUTO_FLIP_MS);
  };
  const next = () => {
    if (!opened) return;
    if (current + 1 >= opened.length) setPhase("summary");
    else {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
      setCurrent(current + 1);
      setFlipped(false);
      later(() => setFlipped(true), AUTO_FLIP_MS);
    }
  };
  const allRevealed = opened !== null && phase === "summary";
  const newCount = opened?.filter((c) => c.isNew).length ?? 0;
  const gained = opened?.reduce((sum, c) => sum + c.fragments, 0) ?? 0;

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
        <section className="mt-6 overflow-x-clip" aria-live="polite">
          {phase === "sealed" || phase === "tearing" ? (
            <Pack tearing={phase === "tearing"} onOpen={tear} />
          ) : phase === "reveal" ? (
            <div className="flex flex-col items-center gap-4 py-2">
              <div className="flex items-center gap-4">
                <p className="text-sm font-bold text-muted tabular-nums">
                  Carte {current + 1} / {opened.length}
                </p>
                <button type="button" onClick={() => setPhase("summary")} className="text-[13px] font-bold text-dim hover:text-text hover:underline">
                  Tout voir
                </button>
              </div>
              <div className="relative w-60 sm:w-72">
                {STACK.slice(0, opened.length - current - 1).map((cls, j) => (
                  <div
                    key={j}
                    aria-hidden
                    className={`absolute inset-0 rounded-xl border-[3px] border-accent-dark bg-linear-150 from-accent-dark to-bg ${cls}`}
                  />
                ))}
                <FlipCard key={current} card={opened[current]} k={0} flipped={flipped} onFlip={() => setFlipped(true)} onNext={next}>
                  <BoosterCard card={opened[current]} catalog={catalog} taste={taste} />
                </FlipCard>
              </div>
              <button type="button" onClick={next} className={`${btn} bg-accent text-on-accent`}>
                {current + 1 < opened.length ? "Carte suivante →" : "Voir tout le booster"}
              </button>
            </div>
          ) : (
            <>
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <h2 className="text-xl font-extrabold">Ton booster</h2>
                <p className="text-[13px] text-muted">
                  {newCount > 1 ? `${newCount} nouvelles cartes` : newCount === 1 ? "1 nouvelle carte" : "Aucune nouvelle carte"}
                  {gained > 0 && ` · ✦ ${nf(gained)} fragments`}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {opened.map((c, k) => (
                  <div key={k} className={`animate-pop ${DEAL_DELAY[k]}`}>
                    <BoosterCard card={c} catalog={catalog} taste={taste} />
                  </div>
                ))}
              </div>
            </>
          )}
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
            Un album que tu as écouté a <b className="text-accent">{pct(VECU_ODDS)}</b> de chances de sortir en version{" "}
            <b className="text-accent">Vécu</b>, avec tes écoutes dessus. Elle ne se fabrique pas avec des fragments.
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
