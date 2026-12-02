"use client";

import { useMemo, useState } from "react";
import { AppLink } from "@/components/ui/AppLink";
import { Paged } from "@/components/ui/Paged";
import { Empty } from "@/components/ui/Section";
import { nf, percent } from "@/lib/format";
import { matchesAll, normalizeText, queryWords } from "@/lib/stats/history";
import { RARITY_LABELS, type Rarity } from "@/lib/tcg/booster";
import { bestRarity, collectionStats, CRAFT_COST, hasVecu } from "@/lib/tcg/collection";
import { useTcg } from "@/lib/tcg/useTcg";
import { TcgHeader } from "./TcgHeader";
import { AlbumCard } from "./AlbumCard";

type Filter = "all" | "owned" | "lived" | "missing";
type Sort = "rarity" | "popular" | "artist" | "year";

const FILTERS: [Filter, string][] = [
  ["all", "Tout le catalogue"],
  ["owned", "Possédées"],
  ["lived", "Vécues"],
  ["missing", "À trouver"],
];
const SORTS: [Sort, string][] = [
  ["rarity", "Rareté"],
  ["popular", "Popularité"],
  ["artist", "Artiste"],
  ["year", "Année"],
];

const chip = (on: boolean) =>
  `rounded-full px-3 py-1 text-xs font-semibold ${on ? "bg-text text-bg" : "bg-elev hover:bg-hover"}`;

export function CollectionView() {
  const tcg = useTcg();
  const [filter, setFilter] = useState<Filter>("owned");
  const [sort, setSort] = useState<Sort>("rarity");
  const [input, setInput] = useState("");
  const q = normalizeText(input);

  const catalog = tcg.catalog;
  const searchText = useMemo(
    () => catalog?.albums.map((a) => normalizeText(`${a.title} ${a.artist}`)) ?? [],
    [catalog],
  );

  if (tcg.error) return <Empty>Le catalogue d’albums n’a pas pu être chargé : {tcg.error}</Empty>;
  if (!tcg.ready || !catalog || !tcg.state || !tcg.taste) return <Empty>Chargement du catalogue…</Empty>;
  const { state, taste } = tcg;
  const stats = collectionStats(state);
  const words = queryWords(q);

  const list = catalog.albums.filter((a) => {
    const owned = bestRarity(state, a.mbid) >= 0;
    if (filter === "owned" && !owned) return false;
    if (filter === "missing" && owned) return false;
    if (filter === "lived" && !hasVecu(state, a.mbid)) return false;
    return !words.length || matchesAll(searchText[a.i], words);
  });
  // Rareté : légendaires d'abord, puis par popularité de l'album (ordre du catalogue).
  if (sort === "rarity") {
    const best = new Map(list.map((a) => [a.i, bestRarity(state, a.mbid)]));
    list.sort((x, y) => best.get(y.i)! - best.get(x.i)! || x.i - y.i);
  }
  if (sort === "artist") list.sort((x, y) => x.artist.localeCompare(y.artist, "fr") || x.year - y.year);
  if (sort === "year") list.sort((x, y) => y.year - x.year || x.i - y.i);
  const livedOwned = [...taste.lived.keys()].filter((i) => hasVecu(state, catalog.albums[i].mbid)).length;

  return (
    <>
      <TcgHeader title="Ma collection" />

      <section className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-3">
        <div className="rounded-panel bg-card px-4 py-3">
          <p className="text-xs font-bold tracking-wider text-muted uppercase">Albums</p>
          <p className="text-2xl font-extrabold tabular-nums">{nf(stats.albums)}</p>
          <p className="text-xs text-muted">{percent(stats.albums, catalog.albums.length)} du catalogue</p>
        </div>
        <div className="rounded-panel bg-card px-4 py-3">
          <p className="text-xs font-bold tracking-wider text-muted uppercase">Cartes</p>
          <p className="text-2xl font-extrabold tabular-nums">{nf(stats.cards)}</p>
          <p className="text-xs text-muted">toutes raretés confondues</p>
        </div>
        <div className="rounded-panel bg-card px-4 py-3">
          <p className="text-xs font-bold tracking-wider text-muted uppercase">Vécues</p>
          <p className="text-2xl font-extrabold tabular-nums">
            {nf(livedOwned)} <span className="text-sm text-muted">/ {nf(taste.lived.size)}</span>
          </p>
          <p className="text-xs text-muted">versions Vécu obtenues, sur tes albums du catalogue</p>
        </div>
        <div className="rounded-panel bg-card px-4 py-3">
          <p className="text-xs font-bold tracking-wider text-muted uppercase">Fragments</p>
          <p className="text-2xl font-extrabold tabular-nums">✦ {nf(state.fragments)}</p>
          <p className="text-xs text-muted">à dépenser ci-dessous</p>
        </div>
      </section>

      <div className="mt-5 mb-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map(([f, label]) => (
            <button key={f} type="button" onClick={() => setFilter(f)} className={chip(filter === f)} aria-pressed={filter === f}>
              {label}
            </button>
          ))}
          <span className="mx-1 text-dim">·</span>
          {SORTS.map(([s, label]) => (
            <button
              key={s}
              type="button"
              onClick={() => setSort(s)}
              className={chip(sort === s)}
              aria-pressed={sort === s}
              title={s === "popular" ? "Albums les plus écoutés sur ListenBrainz d’abord (le n° en haut de la carte)" : undefined}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Chercher un album ou un artiste du catalogue"
          aria-label="Chercher dans le catalogue"
          spellCheck={false}
          className="w-full rounded border border-transparent bg-elev px-3 py-2.5 outline-none placeholder:text-muted focus:border-dim sm:w-96"
        />
        <p className="text-[13px] text-muted">{nf(list.length)} album{list.length > 1 ? "s" : ""}</p>
      </div>

      {list.length === 0 ? (
        <Empty>
          {filter === "owned"
            ? "Aucune carte pour l’instant : ouvre ton premier booster !"
            : filter === "lived"
              ? "Aucune version Vécu pour l’instant : elles sortent de temps en temps sur les albums que tu as écoutés."
              : "Aucun album ne correspond."}
        </Empty>
      ) : (
        <Paged key={`${filter}:${sort}:${q}`} total={list.length} first={48} step={96}>
          {(limit) => (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
              {list.slice(0, limit).map((a) => {
                const best = bestRarity(state, a.mbid);
                const next = (best + 1) as Rarity;
                const cost = best < 3 ? CRAFT_COST[next] : 0;
                return (
                  <AlbumCard
                    key={a.mbid}
                    album={a}
                    rarity={Math.max(0, best) as Rarity}
                    missing={best < 0}
                    lived={hasVecu(state, a.mbid) ? taste.lived.get(a.i) : undefined}
                    rank={a.i + 1}
                    footer={
                      <div className="mt-1 flex flex-wrap gap-1">
                        {best < 3 && (
                          <button
                            type="button"
                            onClick={() => tcg.craftCard(a.mbid, next)}
                            disabled={state.fragments < cost}
                            title={`Fabriquer la version ${RARITY_LABELS[next].toLowerCase()} pour ${cost} fragments`}
                            className="rounded-full bg-elev px-2 py-0.5 text-[10px] font-bold hover:bg-hover disabled:opacity-40"
                          >
                            {best < 0 ? "Fabriquer" : `→ ${RARITY_LABELS[next]}`} ✦ {cost}
                          </button>
                        )}
                        {best >= 0 && (
                          <AppLink
                            href={`/tcg/echange/#donner=${a.mbid}`}
                            className="rounded-full bg-elev px-2 py-0.5 text-[10px] font-bold hover:bg-hover"
                          >
                            Offrir
                          </AppLink>
                        )}
                      </div>
                    }
                  />
                );
              })}
            </div>
          )}
        </Paged>
      )}
    </>
  );
}
