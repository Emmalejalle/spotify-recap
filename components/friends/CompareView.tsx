"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AppLink } from "@/components/ui/AppLink";
import { Empty, Panel, Section } from "@/components/ui/Section";
import { StatCard, StatGrid } from "@/components/ui/StatCard";
import { fmtDay, fmtDuration, nf } from "@/lib/format";
import { useHashParams, useNavigate } from "@/lib/hashState";
import { useLinks } from "@/lib/period";
import { buildCard, CardError, decodeCard, FILE_TOP, parseCardJson, type StatsCard } from "@/lib/share/card";
import { artistBoards, compareCards, groupBoards, type GroupBoard, type Ranked } from "@/lib/share/compare";
import { normalizeText, parseIsoDay } from "@/lib/stats/history";
import { useData } from "@/lib/store/DataProvider";
import { useFriends } from "@/lib/store/friends";

const ME = "Toi";
const chip = (on: boolean) =>
  `flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${on ? "bg-text text-bg" : "bg-elev hover:bg-hover"}`;
const RANK_TEXT = ["text-gold", "text-silver", "text-bronze"];

const cardDate = (c: StatsCard) => {
  const d = parseIsoDay(c.to);
  return d === null ? "date inconnue" : fmtDay(d);
};

function verdict(score: number): string {
  if (score >= 70) return "Âmes sœurs musicales";
  if (score >= 40) return "Beaucoup en commun";
  if (score >= 15) return "Quelques points communs";
  return "Des univers différents";
}

/** Deux séries côte à côte (toi en vert, ton ami en blanc). Valeurs quelconques, normalisées au max. */
function PairBars({ a, b, labels, format }: { a: number[]; b: number[]; labels: string[]; format: (v: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...a, ...b);
  const n = labels.length;
  return (
    <div>
      <p className="mb-2 h-5 truncate text-[13px] text-muted" aria-live="polite">
        {hover === null ? (
          "Survole une barre"
        ) : (
          <b className="text-text">
            {labels[hover]} · toi {format(a[hover])} · {format(b[hover])}
          </b>
        )}
      </p>
      <svg viewBox={`0 0 ${n * 10} 100`} preserveAspectRatio="none" width="100%" height={140} onMouseLeave={() => setHover(null)} role="img" aria-label="Comparaison côte à côte">
        {labels.map((_, i) => (
          <g key={i} onMouseEnter={() => setHover(i)}>
            <rect x={i * 10} y={0} width={10} height={100} className="fill-transparent" />
            <rect x={i * 10 + 1} y={100 - (a[i] / max) * 100} width={3.8} height={(a[i] / max) * 100} className="fill-accent" />
            <rect x={i * 10 + 5.2} y={100 - (b[i] / max) * 100} width={3.8} height={(b[i] / max) * 100} className="fill-text" />
          </g>
        ))}
      </svg>
      <div className="mt-1.5 flex text-[11px] text-muted" aria-hidden>
        {labels.map((l, i) => (
          <span key={i} className="flex flex-1 justify-center whitespace-nowrap">
            {n > 12 && i % 3 ? "" : l}
          </span>
        ))}
      </div>
      <p className="mt-2 flex gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <i className="inline-block size-2.5 rounded-sm bg-accent" /> toi
        </span>
        <span className="flex items-center gap-1.5">
          <i className="inline-block size-2.5 rounded-sm bg-text" /> ton ami
        </span>
      </p>
    </div>
  );
}

/** Barre horizontale proportionnelle (SVG), alignée à gauche ou à droite. */
function HBar({ ratio, right, className }: { ratio: number; right?: boolean; className: string }) {
  const w = Math.max(0, Math.min(1, ratio)) * 100;
  return (
    <svg viewBox="0 0 100 8" preserveAspectRatio="none" width="100%" height="8" aria-hidden>
      <rect x={right ? 0 : 100 - w} y={0} width={w} height={8} rx={2} className={className} />
    </svg>
  );
}

function FaceToFace({ me, them, myKnown, artistId }: { me: StatsCard; them: StatsCard; myKnown: Set<string>; artistId: Map<string, number> }) {
  const links = useLinks();
  const cmp = useMemo(() => compareCards(me, them, myKnown), [me, them, myKnown]);
  const artistLink = (name: string, cls = "hover:underline") => {
    const id = artistId.get(normalizeText(name));
    return id === undefined ? name : <AppLink href={links.artist(id)} className={cls}>{name}</AppLink>;
  };
  const shared = cmp.sharedArtists.slice(0, 15);
  const maxShared = Math.max(1, ...shared.flatMap((s) => [s.mine, s.theirs]));
  const years = [...new Set([...me.years, ...them.years].map(([y]) => y))].sort((x, y) => x - y);
  const yearMs = (c: StatsCard) => years.map((y) => (c.years.find(([yy]) => yy === y)?.[1] ?? 0) * 1000);
  const points = (c: StatsCard) => (c.badges ?? []).reduce((s, [, t]) => s + t + 1, 0);

  return (
    <>
      <section className="mt-4 flex flex-col items-start gap-5 rounded-panel bg-linear-to-br from-accent-dark to-card p-6 sm:flex-row sm:items-center">
        <div className="text-6xl font-black tracking-tighter tabular-nums">{cmp.compatibility} %</div>
        <div>
          <p className="text-xl font-extrabold">{verdict(cmp.compatibility)}</p>
          <p className="text-sm text-cover-text/80">
            Compatibilité entre toi et {them.name}
            {shared.length > 0 && <> · surtout grâce à {shared.slice(0, 3).map((s) => s.name).join(", ")}</>}
          </p>
          <p className="mt-1 text-xs text-cover-text/60">
            Ta carte à jour au {cardDate(me)} · celle de {them.name} au {cardDate(them)}
          </p>
        </div>
      </section>

      <div className="mt-4">
        <StatGrid>
          <StatCard label="Temps d’écoute" value={fmtDuration(me.totals.ms)} sub={`${them.name} : ${fmtDuration(them.totals.ms)}`} />
          <StatCard label="Écoutes" value={nf(me.totals.plays)} sub={`${them.name} : ${nf(them.totals.plays)}`} />
          <StatCard label="Artistes différents" value={nf(me.totals.artists)} sub={`${them.name} : ${nf(them.totals.artists)}`} />
          <StatCard label="Artistes en commun" value={nf(cmp.sharedArtists.length)} sub="dans vos tops" />
          {them.badges && <StatCard label="Paliers de badges" value={nf(points(me))} sub={`${them.name} : ${nf(points(them))}`} />}
        </StatGrid>
      </div>

      {shared.length > 0 && (
        <Section title="Face à face" sub="qui écoute le plus vos artistes communs">
          <div className="rounded-panel bg-card p-4">
            <div className="mb-2 grid grid-cols-[48px_1fr_minmax(0,160px)_1fr_48px] gap-2 text-xs font-semibold text-muted uppercase">
              <span className="text-right">Toi</span>
              <span />
              <span className="text-center">Artiste</span>
              <span />
              <span className="truncate">{them.name}</span>
            </div>
            <ul className="flex flex-col gap-1.5">
              {shared.map((s) => (
                <li key={s.name} className="grid grid-cols-[48px_1fr_minmax(0,160px)_1fr_48px] items-center gap-2 text-[13px]">
                  <span className={`text-right tabular-nums ${s.mine >= s.theirs ? "font-bold text-accent" : "text-muted"}`}>{nf(s.mine)}</span>
                  <HBar ratio={s.mine / maxShared} className="fill-accent" />
                  <span className="truncate text-center">{artistLink(s.name)}</span>
                  <HBar ratio={s.theirs / maxShared} right className="fill-text" />
                  <span className={`tabular-nums ${s.theirs > s.mine ? "font-bold text-text" : "text-muted"}`}>{nf(s.theirs)}</span>
                </li>
              ))}
            </ul>
          </div>
        </Section>
      )}

      <div className="mt-8 grid gap-3.5 lg:grid-cols-2">
        <Panel title={`À découvrir chez ${them.name}`} note="ses artistes que tu n’as jamais écoutés">
          {cmp.discoveries.length ? (
            <ol className="flex flex-col gap-1 text-[13px]">
              {cmp.discoveries.slice(0, 10).map((d, i) => (
                <li key={d.name} className="flex justify-between gap-3">
                  <span className="truncate"><span className="text-muted tabular-nums">{i + 1}.</span> {d.name}</span>
                  <span className="text-muted tabular-nums">{nf(d.plays)} écoutes</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-[13px] text-muted">Tu connais déjà tous ses artistes préférés !</p>
          )}
        </Panel>
        <Panel title={`À faire découvrir à ${them.name}`} note="tes artistes absents de son top">
          <ol className="flex flex-col gap-1 text-[13px]">
            {cmp.mineOnly.slice(0, 10).map((d, i) => (
              <li key={d.name} className="flex justify-between gap-3">
                <span className="truncate"><span className="text-muted tabular-nums">{i + 1}.</span> {artistLink(d.name)}</span>
                <span className="text-muted tabular-nums">{nf(d.plays)} écoutes</span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>

      {cmp.sharedTracks.length > 0 && (
        <Section title="Titres en commun" sub={`${nf(cmp.sharedTracks.length)} dans vos tops`}>
          <ol className="flex flex-col rounded-panel bg-card p-3 text-[13px]">
            {cmp.sharedTracks.slice(0, 10).map((t, i) => (
              <li key={`${t.name}-${t.artist}`} className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-3 rounded px-2 py-1.5 hover:bg-hover">
                <span className="text-right text-muted tabular-nums">{i + 1}</span>
                <span className="truncate"><b className="font-medium">{t.name}</b> <span className="text-muted">· {t.artist}</span></span>
                <span className="text-muted tabular-nums">toi {nf(t.mine)} · {nf(t.theirs)}</span>
              </li>
            ))}
          </ol>
        </Section>
      )}

      <div className="mt-8 grid gap-3.5 lg:grid-cols-2">
        {years.length > 0 && (
          <Panel title="Temps d’écoute par année">
            <PairBars a={yearMs(me)} b={yearMs(them)} labels={years.map(String)} format={fmtDuration} />
          </Panel>
        )}
        {me.hours && them.hours && (
          <Panel title="À quelle heure vous écoutez" note="part de votre temps">
            <PairBars a={me.hours} b={them.hours} labels={Array.from({ length: 24 }, (_, h) => `${h}h`)} format={(v) => `${(v / 10).toLocaleString("fr-FR")} %`} />
          </Panel>
        )}
      </div>
    </>
  );
}

function formatBoard(b: GroupBoard, v: number) {
  return b.unit === "time" ? fmtDuration(v) : nf(v);
}

function Podium({ ranking, names, format }: { ranking: Ranked[]; names: string[]; format: (v: number) => string }) {
  return (
    <ol className="flex flex-col gap-1 text-[13px]">
      {ranking.map((r, i) => (
        <li key={r.who} className="flex justify-between gap-3">
          <span className={`truncate ${i < 3 ? `font-bold ${RANK_TEXT[i]}` : ""}`}>
            {i + 1}. {names[r.who]}
          </span>
          <span className="text-muted tabular-nums">{format(r.value)}</span>
        </li>
      ))}
    </ol>
  );
}

function GroupView({ cards }: { cards: StatsCard[] }) {
  const names = cards.map((c, i) => (i === 0 ? ME : c.name));
  const boards = groupBoards(cards);
  const artists = artistBoards(cards, 18);
  return (
    <>
      <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3">
        {boards.map((b) => (
          <Panel key={b.id} title={b.title}>
            <Podium ranking={b.ranking} names={names} format={(v) => formatBoard(b, v)} />
          </Panel>
        ))}
      </div>
      {artists.length > 0 ? (
        <Section title="Qui écoute le plus…" sub="les artistes que vous êtes au moins deux à écouter">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3">
            {artists.map((a) => (
              <Panel key={a.name} title={a.name}>
                <Podium ranking={a.ranking} names={names} format={(v) => `${nf(v)} écoutes`} />
              </Panel>
            ))}
          </div>
        </Section>
      ) : (
        <p className="mt-6 text-[13px] text-muted">Aucun artiste en commun dans vos tops pour l’instant.</p>
      )}
    </>
  );
}

export function CompareView() {
  const { index: ix, dataset: ds } = useData();
  const params = useHashParams();
  const nav = useNavigate();
  const code = params.get("c");
  const { friends, add, remove, has } = useFriends();
  const [incoming, setIncoming] = useState<StatsCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<"duo" | "group">("duo");
  const fileRef = useRef<HTMLInputElement>(null);

  // Carte reçue par lien (#c=…) : décodée et validée, jamais enregistrée sans clic.
  useEffect(() => {
    if (!code) return;
    let alive = true;
    setError(null);
    decodeCard(code)
      .then((c) => {
        if (!alive) return;
        setIncoming(c);
        setSelected(c.name);
        setTab("duo");
      })
      .catch((e) => alive && setError(e instanceof CardError ? e.message : "Lien de carte invalide."));
    return () => {
      alive = false;
    };
  }, [code]);

  const me = useMemo(
    () => (ix ? buildCard(ix, { name: ME, top: FILE_TOP, habits: true, badges: true, countries: false }) : null),
    [ix],
  );
  const myKnown = useMemo(() => new Set(ds?.artists.map(normalizeText) ?? []), [ds]);
  const artistId = useMemo(() => new Map(ds?.artists.map((n, i) => [normalizeText(n), i]) ?? []), [ds]);

  if (!me || friends === null) return null;

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const c = parseCardJson(await file.text());
      setIncoming(c);
      setSelected(c.name);
      setTab("duo");
    } catch (e) {
      setError(e instanceof CardError ? e.message : "Fichier de carte illisible.");
    }
  };

  const saveIncoming = () => {
    if (!incoming) return;
    add(incoming);
    setIncoming(null);
    if (code) nav("/comparer/", { replace: true, scroll: false }); // retire la carte de l'URL
  };

  const pool = incoming ? [...friends.filter((f) => f.name.toLowerCase() !== incoming.name.toLowerCase()), incoming] : friends;
  const current = pool.find((f) => f.name === selected) ?? (incoming ?? friends[0] ?? null);

  return (
    <>
      <div className="mt-2.5 mb-2 flex flex-wrap items-baseline gap-x-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Comparer avec tes amis</h1>
        <AppLink href="/partager" className="text-[13px] font-bold text-muted hover:text-text hover:underline">
          Partager ta carte →
        </AppLink>
      </div>

      {error && (
        <p role="alert" className="mb-3 rounded-panel border border-danger bg-card p-3 text-[13px] text-danger">
          {error}
        </p>
      )}

      {incoming && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-panel bg-card p-4">
          <p className="flex-1 text-sm">
            <b>Carte de {incoming.name}</b> <span className="text-muted">· à jour au {cardDate(incoming)}</span>
          </p>
          <button type="button" onClick={saveIncoming} className="rounded-full bg-accent px-4 py-2 text-[13px] font-bold text-on-accent">
            {has(incoming) ? "Mettre à jour dans mes amis" : "Ajouter à mes amis"}
          </button>
        </div>
      )}

      <div className="mb-2 flex flex-wrap items-center gap-2">
        {pool.map((f) => (
          <span key={f.name} className={chip(current?.name === f.name && tab === "duo")}>
            <button type="button" onClick={() => { setSelected(f.name); setTab("duo"); }}>
              {f.name}
            </button>
            {friends.includes(f) && (
              <button type="button" onClick={() => remove(f.name)} aria-label={`Retirer ${f.name} de mes amis`} className="opacity-60 hover:opacity-100">
                ✕
              </button>
            )}
          </span>
        ))}
        {pool.length >= 1 && (
          <button type="button" onClick={() => setTab("group")} className={chip(tab === "group")}>
            Groupe ({pool.length + 1})
          </button>
        )}
        <button type="button" onClick={() => fileRef.current?.click()} className="rounded-full border border-dim px-3.5 py-1.5 text-[13px] font-semibold hover:border-text">
          Importer un fichier
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>

      {!current ? (
        <Empty>
          Pas encore d’amis ici. Demande-leur le lien de leur carte (bouton « Partager ta carte » dans leur Recap),
          ou{" "}
          <AppLink href="/partager" className="font-bold text-text hover:underline">
            partage la tienne
          </AppLink>{" "}
          en premier.
        </Empty>
      ) : tab === "group" ? (
        <GroupView cards={[me, ...pool]} />
      ) : (
        <FaceToFace me={me} them={current} myKnown={myKnown} artistId={artistId} />
      )}
    </>
  );
}
