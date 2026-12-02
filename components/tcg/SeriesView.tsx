"use client";

import { useMemo, useState } from "react";
import { Paged } from "@/components/ui/Paged";
import { Empty } from "@/components/ui/Section";
import { nf, plural } from "@/lib/format";
import { matchesAll, normalizeText, queryWords } from "@/lib/stats/history";
import type { Catalog } from "@/lib/tcg/catalog";
import type { TcgState } from "@/lib/tcg/collection";
import { seriesProgress, type Series, type SeriesKind, type SeriesProgress } from "@/lib/tcg/series";
import { useTcg } from "@/lib/tcg/useTcg";
import { AlbumArt } from "./AlbumCard";
import { TcgHeader } from "./TcgHeader";

type Filter = "progress" | SeriesKind | "done";

const FILTERS: [Filter, string][] = [
  ["progress", "En cours"],
  ["lived", "Ta bande-son"],
  ["decade", "Décennies"],
  ["artist", "Artistes"],
  ["done", "Terminées"],
];

const chip = (on: boolean) =>
  `rounded-full px-3 py-1 text-xs font-semibold ${on ? "bg-text text-bg" : "bg-elev hover:bg-hover"}`;

function SeriesRow({
  series,
  progress,
  catalog,
  state,
  onClaim,
}: {
  series: Series;
  progress: SeriesProgress;
  catalog: Catalog;
  state: TcgState;
  onClaim: () => void;
}) {
  const [open, setOpen] = useState(false);
  const { owned, total, complete, claimed } = progress;
  return (
    <li className="rounded-panel bg-card p-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="min-w-0 flex-1 text-left">
          <p className="truncate font-bold">{series.title}</p>
          <p className="truncate text-[13px] text-muted">{series.subtitle}</p>
        </button>
        <div className="flex items-center gap-3">
          <p className="text-[13px] font-bold tabular-nums">
            {nf(owned)} <span className="text-muted">/ {nf(total)}</span>
          </p>
          {claimed ? (
            <span className="rounded-full bg-elev px-3 py-1 text-xs font-bold text-accent">✓ Récupéré</span>
          ) : complete ? (
            <button type="button" onClick={onClaim} className="rounded-full bg-accent px-3 py-1 text-xs font-extrabold text-on-accent hover:scale-105">
              Récupérer {plural(series.reward, "booster", "boosters")}
            </button>
          ) : (
            <span className="text-xs text-muted">+{plural(series.reward, "booster", "boosters")}</span>
          )}
        </div>
      </div>
      <svg viewBox="0 0 100 2" preserveAspectRatio="none" className="mt-3 block h-1.5 w-full" aria-hidden>
        <rect width="100" height="2" rx="1" className="fill-elev" />
        <rect width={(owned / total) * 100} height="2" rx="1" className={complete ? "fill-accent" : "fill-text"} />
      </svg>
      {open && (
        <ul className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
          {series.albums.map((i) => {
            const a = catalog.albums[i];
            const has = Boolean(state.owned[a.mbid]);
            return (
              <li key={a.mbid} title={`${a.title} – ${a.artist}${a.year ? ` (${a.year})` : ""}${has ? "" : " · à trouver"}`}>
                <AlbumArt album={a} className={`rounded ${has ? "" : "opacity-25 grayscale"}`} />
                <p className={`mt-1 truncate text-[10px] ${has ? "" : "text-dim"}`}>{a.title}</p>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

export function SeriesView() {
  const tcg = useTcg();
  const [filter, setFilter] = useState<Filter>("progress");
  const [input, setInput] = useState("");
  const words = queryWords(normalizeText(input));
  const { series, state, catalog } = tcg;

  const rows = useMemo(
    () => (series && state && catalog ? series.map((s) => ({ s, p: seriesProgress(s, state, catalog) })) : []),
    [series, state, catalog],
  );

  if (tcg.error) return <Empty>Le catalogue d’albums n’a pas pu être chargé : {tcg.error}</Empty>;
  if (!tcg.ready || !series || !state || !catalog) return <Empty>Chargement du catalogue…</Empty>;

  const toClaim = rows.filter((r) => r.p.complete && !r.p.claimed);
  const done = rows.filter((r) => r.p.complete).length;
  let list = rows.filter(({ s, p }) => {
    if (filter === "progress") return p.owned > 0 && !p.claimed;
    if (filter === "done") return p.complete;
    return s.kind === filter;
  });
  if (words.length) list = list.filter(({ s }) => matchesAll(normalizeText(`${s.title} ${s.subtitle}`), words));
  // Les plus proches de la complétion d'abord (à récupérer en tête), sauf pour les décennies (ordre chronologique).
  if (filter !== "decade") {
    list = [...list].sort(
      (x, y) =>
        Number(y.p.complete && !y.p.claimed) - Number(x.p.complete && !x.p.claimed) ||
        y.p.owned / y.p.total - x.p.owned / x.p.total ||
        y.p.owned - x.p.owned,
    );
  }

  return (
    <>
      <TcgHeader title="Séries" />
      <p className="mb-4 max-w-2xl text-[13px] text-muted">
        Complète une série (au moins une carte de chaque album, peu importe la rareté) pour gagner des boosters : la
        discographie d’un artiste, les incontournables d’une décennie, ou ta bande-son, tirée de ton historique.{" "}
        {nf(done)} série{done > 1 ? "s" : ""} terminée{done > 1 ? "s" : ""} sur {nf(rows.length)}.
      </p>

      {toClaim.length > 0 && (
        <p className="mb-4 rounded-panel bg-accent-dark px-4 py-3 text-sm font-bold">
          {toClaim.length > 1 ? `${toClaim.length} séries terminées attendent` : "Une série terminée attend"} ta récompense !
        </p>
      )}

      <div className="mb-3 flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map(([f, label]) => (
            <button key={f} type="button" onClick={() => setFilter(f)} className={chip(filter === f)} aria-pressed={filter === f}>
              {label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Chercher une série (artiste, décennie…)"
          aria-label="Chercher une série"
          spellCheck={false}
          className="w-full rounded border border-transparent bg-elev px-3 py-2.5 outline-none placeholder:text-muted focus:border-dim sm:w-96"
        />
      </div>

      {list.length === 0 ? (
        <Empty>
          {filter === "progress"
            ? "Aucune série commencée : ouvre des boosters, chaque carte fait avancer la discographie de son artiste."
            : filter === "lived"
              ? "Pas assez de tes albums dans le catalogue pour former ta bande-son."
              : "Aucune série ne correspond."}
        </Empty>
      ) : (
        <Paged key={`${filter}:${input}`} total={list.length} first={30} step={60}>
          {(limit) => (
            <ul className="flex flex-col gap-2.5">
              {list.slice(0, limit).map(({ s, p }) => (
                <SeriesRow key={s.id} series={s} progress={p} catalog={catalog} state={state} onClaim={() => tcg.claimSet(s)} />
              ))}
            </ul>
          )}
        </Paged>
      )}
    </>
  );
}
