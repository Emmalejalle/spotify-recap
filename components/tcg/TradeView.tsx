"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AppLink } from "@/components/ui/AppLink";
import { Empty } from "@/components/ui/Section";
import { fmtDay, nf } from "@/lib/format";
import { useHashParams } from "@/lib/hashState";
import { matchesAll, normalizeText, queryWords } from "@/lib/stats/history";
import { loadSharePrefs } from "@/lib/store/friends";
import { RARITY_LABELS, type Rarity } from "@/lib/tcg/booster";
import type { Catalog, CatalogAlbum } from "@/lib/tcg/catalog";
import { bestRarity, lowestRarity, type GiftCard, type TcgState } from "@/lib/tcg/collection";
import { decodeGift, GIFT_MAX_CARDS, type Gift, type ReceiveResult } from "@/lib/tcg/gift";
import { giftUrl, useTcg } from "@/lib/tcg/useTcg";
import { AlbumArt, AlbumCard, RARITY_TEXT } from "./AlbumCard";
import { TcgHeader } from "./TcgHeader";

type Tcg = ReturnType<typeof useTcg>;

const btn = "rounded-full px-5 py-2.5 text-sm font-extrabold transition hover:scale-105 disabled:pointer-events-none disabled:opacity-40";
const field =
  "w-full rounded border border-transparent bg-elev px-3 py-2.5 outline-none placeholder:text-muted focus:border-dim";

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Lien à transmettre, avec copie. */
function LinkBox({ url, hint }: { url: string; hint: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="mt-3 flex flex-col gap-2">
      <div className="flex gap-2">
        <input readOnly value={url} aria-label="Lien" onFocus={(e) => e.target.select()} className={`${field} min-w-0 flex-1 text-xs`} />
        <button
          type="button"
          onClick={async () => setMsg((await copy(url)) ? "Lien copié." : "Copie impossible : sélectionne le lien pour le copier.")}
          className={`${btn} shrink-0 bg-text text-bg`}
        >
          Copier
        </button>
      </div>
      <p className="text-[13px] text-muted" aria-live="polite">
        {msg ?? hint}
      </p>
    </div>
  );
}

/** Ligne compacte d'un album (sélecteurs et historique). */
function AlbumLine({ album, rarity, children }: { album: CatalogAlbum; rarity?: Rarity; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="size-10 shrink-0 overflow-hidden rounded">
        <AlbumArt album={album} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{album.title}</p>
        <p className="truncate text-xs text-muted">
          {album.artist}
          {rarity !== undefined && <b className={`ml-1.5 ${RARITY_TEXT[rarity]}`}>{RARITY_LABELS[rarity]}</b>}
        </p>
      </div>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Réception d'un cadeau (#g=…)                                        */
/* ------------------------------------------------------------------ */

function Receive({ code, tcg, catalog, state, pseudo }: { code: string; tcg: Tcg; catalog: Catalog; state: TcgState; pseudo: string }) {
  const [gift, setGift] = useState<Gift | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ result: ReceiveResult; replyCode: string | null } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    decodeGift(code)
      .then((g) => alive && (setGift(g), setError(null)))
      .catch((e: Error) => alive && (setGift(null), setError(e.message)));
    return () => {
      alive = false;
    };
  }, [code]);

  if (error) return <Empty>{error}</Empty>;
  if (!gift) return <Empty>Ouverture du cadeau…</Empty>;

  const sender = gift.from || "Quelqu’un";
  const want = gift.want ? catalog.byMbid.get(gift.want) : undefined;
  const wantRarity = gift.want ? lowestRarity(state, gift.want) : -1;
  const already = state.received.includes(gift.id);
  const own = state.sent.some((g) => g.id === gift.id);

  const accept = async (giveBack: boolean) => {
    setBusy(true);
    try {
      setDone(await tcg.receive(gift, giveBack, pseudo));
    } finally {
      setBusy(false);
    }
  };

  const cards = done?.result.ok ? done.result.cards : gift.cards.map((card) => ({ card, isNew: undefined, fragments: 0 }));
  const unknown = gift.cards.filter(([m]) => !catalog.byMbid.has(m)).length;

  return (
    <section className="rounded-panel bg-linear-to-br from-accent-dark to-card p-5">
      <h2 className="text-xl font-extrabold">
        {gift.reply ? `${sender} te rend sa part de l’échange` : `${sender} t’offre ${gift.cards.length > 1 ? `${gift.cards.length} cartes` : "une carte"}`}
      </h2>
      {want && !done && (
        <p className="mt-1 text-sm">
          En échange, {gift.from || "cette personne"} aimerait <b>{want.title}</b> de {want.artist}.
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards
          .filter(({ card }) => catalog.byMbid.has(card[0]))
          .map(({ card, isNew, fragments }) => (
            <AlbumCard
              key={`${card[0]}:${card[1]}`}
              album={catalog.byMbid.get(card[0])!}
              rarity={card[1]}
              lived={tcg.taste?.lived.get(catalog.byMbid.get(card[0])!.i)}
              footer={
                isNew !== undefined && (
                  <p className={`mt-0.5 text-[10px] font-bold ${isNew ? "text-accent" : "text-muted"}`}>
                    {isNew ? "Nouvelle !" : `Doublon → ✦ ${fragments}`}
                  </p>
                )
              }
            />
          ))}
      </div>
      {unknown > 0 && (
        <p className="mt-2 text-[13px] text-muted">
          {unknown > 1 ? `${unknown} cartes ne sont` : "Une carte n’est"} pas dans ta version du catalogue et ne pourra pas être ajoutée.
        </p>
      )}

      {done ? (
        done.result.ok ? (
          <div className="mt-4">
            <p className="font-bold">C’est dans ta collection !</p>
            {done.replyCode && want && (
              <LinkBox
                url={giftUrl(done.replyCode)}
                hint={`Envoie ce lien à ${gift.from || "cette personne"} : il contient ta carte ${want.title}, qui a quitté ta collection.`}
              />
            )}
          </div>
        ) : (
          <p className="mt-4 font-bold">{done.result.reason === "own" ? "C’est ton propre cadeau." : "Ce cadeau est déjà dans ta collection."}</p>
        )
      ) : own ? (
        <p className="mt-4 text-sm font-bold">C’est un cadeau que tu as créé : envoie ce lien à la personne de ton choix.</p>
      ) : already ? (
        <p className="mt-4 text-sm font-bold">Tu as déjà récupéré ce cadeau.</p>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {want && wantRarity >= 0 ? (
            <>
              <button type="button" disabled={busy} onClick={() => accept(true)} className={`${btn} bg-accent text-on-accent`}>
                Accepter et donner {want.title} ({RARITY_LABELS[wantRarity].toLowerCase()})
              </button>
              <button type="button" disabled={busy} onClick={() => accept(false)} className={`${btn} border border-text`}>
                Accepter sans rien donner
              </button>
            </>
          ) : (
            <>
              <button type="button" disabled={busy} onClick={() => accept(false)} className={`${btn} bg-accent text-on-accent`}>
                Ajouter à ma collection
              </button>
              {want && <span className="text-[13px] text-muted">Tu n’as pas {want.title} : tu peux quand même accepter.</span>}
            </>
          )}
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Création d'un cadeau ou d'un échange                                */
/* ------------------------------------------------------------------ */

function Compose({ tcg, catalog, state, preselect, pseudo, setPseudo }: {
  tcg: Tcg;
  catalog: Catalog;
  state: TcgState;
  preselect: string | null;
  pseudo: string;
  setPseudo: (p: string) => void;
}) {
  const [picked, setPicked] = useState<GiftCard[]>(() => {
    if (!preselect) return [];
    const r = lowestRarity(state, preselect);
    return r >= 0 ? [[preselect, r as Rarity]] : [];
  });
  const [want, setWant] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [wq, setWq] = useState("");
  const [created, setCreated] = useState<{ code: string; copied: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const ownedCards = useMemo(() => {
    const out: { album: CatalogAlbum; rarity: Rarity; text: string }[] = [];
    for (const [mbid, bits] of Object.entries(state.owned)) {
      const album = catalog.byMbid.get(mbid);
      if (!album) continue;
      for (let r = 3; r >= 0; r--) {
        if (bits & (1 << r)) out.push({ album, rarity: r as Rarity, text: normalizeText(`${album.title} ${album.artist} ${RARITY_LABELS[r]}`) });
      }
    }
    return out.sort((a, b) => b.rarity - a.rarity || a.album.i - b.album.i);
  }, [state.owned, catalog]);

  const words = queryWords(normalizeText(q));
  const isPicked = (m: string, r: number) => picked.some(([pm, pr]) => pm === m && pr === r);
  const choices = ownedCards.filter((c) => !isPicked(c.album.mbid, c.rarity) && (!words.length || matchesAll(c.text, words))).slice(0, 20);

  const wantWords = queryWords(normalizeText(wq));
  const wantChoices = wantWords.length
    ? catalog.albums.filter((a) => matchesAll(normalizeText(`${a.title} ${a.artist}`), wantWords)).slice(0, 8)
    : [];
  const wantAlbum = want ? catalog.byMbid.get(want) : undefined;

  const create = async () => {
    setBusy(true);
    try {
      const r = await tcg.sendGift(picked, want, pseudo);
      if (r) {
        setPicked([]);
        setWant(null);
        setCreated({ code: r.code, copied: await copy(giftUrl(r.code)) });
      }
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    return (
      <section className="rounded-panel bg-card p-5">
        <h2 className="text-lg font-extrabold">{created.copied ? "Lien créé et copié" : "Lien créé"}</h2>
        <LinkBox url={giftUrl(created.code)} hint="Envoie-le par message à la personne de ton choix. Le cadeau voyage dans le lien : rien ne passe par un serveur." />
        <button type="button" onClick={() => setCreated(null)} className="mt-3 text-[13px] font-bold text-muted hover:text-text hover:underline">
          Créer un autre cadeau
        </button>
      </section>
    );
  }

  return (
    <section className="rounded-panel bg-card p-5">
      <h2 className="text-lg font-extrabold">Offrir ou proposer un échange</h2>
      <p className="mt-1 text-[13px] text-muted">
        Choisis jusqu’à {GIFT_MAX_CARDS} cartes à donner, et éventuellement un album que tu voudrais en retour. Tu obtiens un lien à envoyer :
        les cartes quittent ta collection dès sa création.
      </p>

      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-bold">
            Tu donnes <span className="font-normal text-muted">({picked.length}/{GIFT_MAX_CARDS})</span>
          </h3>
          {picked.length > 0 && (
            <ul className="mb-3 flex flex-col gap-2">
              {picked.map(([m, r]) => (
                <li key={`${m}:${r}`} className="rounded bg-elev p-2">
                  <AlbumLine album={catalog.byMbid.get(m)!} rarity={r}>
                    <button
                      type="button"
                      onClick={() => setPicked(picked.filter(([pm, pr]) => pm !== m || pr !== r))}
                      aria-label="Retirer"
                      className="rounded-full px-2 text-lg text-muted hover:text-text"
                    >
                      ×
                    </button>
                  </AlbumLine>
                </li>
              ))}
            </ul>
          )}
          {ownedCards.length === 0 ? (
            <p className="text-[13px] text-muted">Tu n’as encore aucune carte : ouvre un booster d’abord.</p>
          ) : (
            picked.length < GIFT_MAX_CARDS && (
              <>
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher dans tes cartes" aria-label="Chercher dans tes cartes" spellCheck={false} className={field} />
                <ul className="mt-2 flex max-h-72 flex-col overflow-y-auto">
                  {choices.map((c) => (
                    <li key={`${c.album.mbid}:${c.rarity}`}>
                      <button
                        type="button"
                        onClick={() => setPicked([...picked, [c.album.mbid, c.rarity]])}
                        className="w-full rounded p-2 text-left hover:bg-hover"
                      >
                        <AlbumLine album={c.album} rarity={c.rarity} />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )
          )}
        </div>

        <div>
          <h3 className="mb-2 text-sm font-bold">
            Tu voudrais en retour <span className="font-normal text-muted">(facultatif)</span>
          </h3>
          {wantAlbum ? (
            <div className="rounded bg-elev p-2">
              <AlbumLine album={wantAlbum}>
                <button type="button" onClick={() => setWant(null)} aria-label="Retirer" className="rounded-full px-2 text-lg text-muted hover:text-text">
                  ×
                </button>
              </AlbumLine>
              {bestRarity(state, wantAlbum.mbid) >= 0 && <p className="mt-1 text-xs text-muted">Tu as déjà cet album (une autre rareté peut t’intéresser).</p>}
            </div>
          ) : (
            <>
              <input type="search" value={wq} onChange={(e) => setWq(e.target.value)} placeholder="Chercher un album du catalogue" aria-label="Album demandé en retour" spellCheck={false} className={field} />
              <ul className="mt-2 flex flex-col">
                {wantChoices.map((a) => (
                  <li key={a.mbid}>
                    <button type="button" onClick={() => (setWant(a.mbid), setWq(""))} className="w-full rounded p-2 text-left hover:bg-hover">
                      <AlbumLine album={a} />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          <h3 className="mt-5 mb-2 text-sm font-bold">
            Ton pseudo <span className="font-normal text-muted">(facultatif, visible par la personne)</span>
          </h3>
          <input value={pseudo} onChange={(e) => setPseudo(e.target.value.slice(0, 40))} placeholder="Ex. Alex" aria-label="Ton pseudo" className={field} />
        </div>
      </div>

      <button type="button" disabled={!picked.length || busy} onClick={create} className={`${btn} mt-5 bg-accent text-on-accent`}>
        {want ? "Créer le lien d’échange" : "Créer le lien cadeau"}
      </button>
    </section>
  );
}

function Sent({ catalog, state }: { catalog: Catalog; state: TcgState }) {
  const [shown, setShown] = useState<string | null>(null);
  if (!state.sent.length) return null;
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-lg font-extrabold">Cadeaux envoyés</h2>
      <ul className="flex flex-col gap-2">
        {[...state.sent].reverse().map((g) => {
          const names = g.cards.map(([m]) => catalog.byMbid.get(m)?.title ?? "album inconnu");
          const want = g.want ? catalog.byMbid.get(g.want)?.title : null;
          return (
            <li key={g.id} className="rounded-panel bg-card px-4 py-3 text-[13px]">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="min-w-0 flex-1">
                  <span className="text-muted">{fmtDay(g.day)} · </span>
                  {names.join(", ")}
                  {want && <span className="text-muted"> · contre {want}</span>}
                </p>
                <button type="button" onClick={() => setShown(shown === g.id ? null : g.id)} className="font-bold text-muted hover:text-text hover:underline">
                  {shown === g.id ? "Masquer" : "Lien"}
                </button>
              </div>
              {shown === g.id && <LinkBox url={giftUrl(g.code)} hint="Le même lien ne peut être accepté qu’une fois par collection." />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function TradeView() {
  const tcg = useTcg();
  const params = useHashParams();
  const code = params.get("g");
  const give = params.get("donner");
  const [pseudo, setPseudo] = useState("");

  useEffect(() => {
    loadSharePrefs().then((p) => setPseudo((cur) => cur || p.name));
  }, []);

  if (tcg.error) return <Empty>Le catalogue d’albums n’a pas pu être chargé : {tcg.error}</Empty>;
  if (!tcg.ready || !tcg.catalog || !tcg.state) return <Empty>Chargement du catalogue…</Empty>;
  const { catalog, state } = tcg;

  return (
    <>
      <TcgHeader title="Échanges" />
      {code ? (
        <>
          <Receive key={code} code={code} tcg={tcg} catalog={catalog} state={state} pseudo={pseudo} />
          <p className="mt-4 text-[13px]">
            <AppLink href="/tcg/echange" className="font-bold text-muted hover:text-text hover:underline">
              Offrir des cartes à ton tour →
            </AppLink>
          </p>
        </>
      ) : (
        <Compose key={give ?? ""} tcg={tcg} catalog={catalog} state={state} preselect={give} pseudo={pseudo} setPseudo={setPseudo} />
      )}
      <Sent catalog={catalog} state={state} />
      <p className="mt-6 max-w-2xl text-xs text-dim">
        Sans serveur, un lien de cadeau est autonome : il ne s’ajoute qu’une fois à une collection, mais rien n’empêche de
        l’envoyer à plusieurs personnes. C’est un jeu entre amis : {nf(state.received.length)} cadeau
        {state.received.length > 1 ? "x" : ""} reçu{state.received.length > 1 ? "s" : ""} jusqu’ici.
      </p>
    </>
  );
}
