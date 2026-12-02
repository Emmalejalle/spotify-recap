// Construit le catalogue d'albums du TCG à partir de ListenBrainz / MusicBrainz (données CC0).
//
// 1. Top artistes de ListenBrainz (tout l'historique + année en cours).
// 2. Pour chacun, ses albums les plus écoutés (endpoint « popularity »).
// 3. Filtrage (vrais albums, assez écoutés), dédoublonnage, tri par popularité.
//
// Usage : npm run build-catalog -- [nbArtistesParClassement=1000] [albumsMaxParArtiste=12]
//
// Jeton ListenBrainz requis (compte gratuit, https://listenbrainz.org/settings/) :
// mets la ligne  LISTENBRAINZ_TOKEN=ton-jeton  dans un fichier .env.catalog à la racine
// (ignoré par git), ou passe la variable d'environnement LISTENBRAINZ_TOKEN.
// Le jeton n'est utilisé que pour construire le catalogue, jamais par l'appli.
// Sortie : public/catalog/albums.v1.json (servi tel quel par le site statique).
// Les réponses sont mises en cache dans .cache/catalog/ : relancer reprend là où ça s'est arrêté.
//
// Les requêtes sont anonymes (aucune information personnelle) et respectent les en-têtes
// X-RateLimit-* de l'API. Les tags / genres de MusicBrainz (licence CC BY-NC-SA) ne sont pas utilisés.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";

const API = "https://api.listenbrainz.org/1";
const USER_AGENT = process.env.CATALOG_USER_AGENT || "SpotifyRecapCatalogBuilder/0.1";
const ARTISTS_PER_RANGE = Number(process.argv[2] ?? 1000);
const MAX_ALBUMS_PER_ARTIST = Number(process.argv[3] ?? 12);
const CACHE_DIR = ".cache/catalog";
const OUT = "public/catalog/albums.v1.json";

/** Un album doit réunir au moins ce nombre d'auditeurs… */
const MIN_USERS = 150;
/** …et au moins cette part des auditeurs de l'album le plus écouté de l'artiste (écarte les bootlegs). */
const MIN_SHARE_OF_TOP = 0.02;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Enregistrements de concerts datés (« 1998-11-24: Live… ») : des bootlegs, pas des albums. */
const BOOTLEG_TITLE = /^\d{4}[-./]\d{2}[-./]\d{2}/;
/** Compilations sans artiste réel. */
const NOT_AN_ARTIST = new Set(["various artists", "[unknown]", "[anonymous]", "[no artist]"]);

/** Jeton ListenBrainz : variable d'environnement, sinon fichier .env.catalog (jamais affiché). */
async function readToken() {
  if (process.env.LISTENBRAINZ_TOKEN) return process.env.LISTENBRAINZ_TOKEN.trim();
  try {
    const env = await readFile(".env.catalog", "utf8");
    const m = /^\s*LISTENBRAINZ_TOKEN\s*=\s*"?([^"\s]+)"?\s*$/m.exec(env);
    if (m) return m[1];
  } catch {
    /* pas de fichier */
  }
  return "";
}

let TOKEN = "";

async function cached(url) {
  const file = join(CACHE_DIR, createHash("sha1").update(url).digest("hex") + ".json");
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    /* pas en cache */
  }
  for (let attempt = 0; attempt < 6; attempt++) {
    const headers = { "User-Agent": USER_AGENT, Accept: "application/json" };
    if (TOKEN) headers.Authorization = `Token ${TOKEN}`;
    const res = await fetch(url, { headers });
    if (res.status === 401) {
      throw new Error(
        "ListenBrainz refuse la requête (401) : jeton manquant ou invalide. Crée un compte gratuit sur " +
          "https://listenbrainz.org, copie ton « User token » depuis https://listenbrainz.org/settings/ et " +
          "mets la ligne LISTENBRAINZ_TOKEN=ton-jeton dans le fichier .env.catalog.",
      );
    }
    const remaining = Number(res.headers.get("x-ratelimit-remaining") ?? 10);
    const resetIn = Number(res.headers.get("x-ratelimit-reset-in") ?? 1);
    if (res.status === 429 || res.status >= 500) {
      await sleep(Math.max(resetIn, 2 ** attempt) * 1000 + 250);
      continue;
    }
    if (remaining <= 1) await sleep(resetIn * 1000 + 250);
    if (res.status === 204 || res.status === 404) {
      await writeFile(file, "null");
      return null;
    }
    if (!res.ok) throw new Error(`${res.status} sur ${url}`);
    // Réponse inattendue (page HTML d'erreur d'un proxy…) : erreur passagère, on réessaie.
    let data;
    try {
      data = await res.json();
    } catch {
      await sleep(2 ** attempt * 1000 + 500);
      continue;
    }
    await writeFile(file, JSON.stringify(data));
    return data;
  }
  return SKIPPED;
}

/** Marqueur d'une requête abandonnée après plusieurs essais (non mise en cache : retentée au prochain lancement). */
const SKIPPED = Symbol("skipped");
let skipped = 0;

const hex = (c) =>
  c && [c.red, c.green, c.blue].every((v) => Number.isInteger(v) && v >= 0 && v <= 255)
    ? "#" + [c.red, c.green, c.blue].map((v) => v.toString(16).padStart(2, "0")).join("")
    : "";

async function main() {
  TOKEN = await readToken();
  if (!TOKEN) console.warn("⚠ Pas de jeton ListenBrainz : l'étape « albums par artiste » échouera (voir l'en-tête du script).");
  await mkdir(CACHE_DIR, { recursive: true });
  await mkdir("public/catalog", { recursive: true });

  // 1. Artistes
  const artists = new Map();
  for (const range of ["all_time", "this_year"]) {
    const d = await cached(`${API}/stats/sitewide/artists?range=${range}&count=${ARTISTS_PER_RANGE}`);
    if (d === SKIPPED) throw new Error(`Classement des artistes (${range}) indisponible, réessaie plus tard.`);
    for (const a of d?.payload?.artists ?? []) if (a.artist_mbid) artists.set(a.artist_mbid, a.artist_name);
  }
  console.log(`${artists.size} artistes`);

  // 2. Albums par artiste
  const albums = new Map();
  let done = 0;
  for (const [mbid, name] of artists) {
    const res = await cached(`${API}/popularity/top-release-groups-for-artist/${mbid}`);
    if (res === SKIPPED) {
      skipped++;
      console.warn(`⚠ ${name} ignoré après plusieurs erreurs (sera retenté au prochain lancement)`);
    }
    const list = Array.isArray(res) ? res : [];
    const candidates = list.filter(
      (r) =>
        r?.release_group?.type === "Album" &&
        r.release_group_mbid &&
        r.release_group?.name &&
        r.release_group?.date &&
        !BOOTLEG_TITLE.test(r.release_group.name) &&
        !NOT_AN_ARTIST.has(String(r.artist?.name ?? "").trim().toLowerCase()),
    );
    const topUsers = Math.max(0, ...candidates.map((r) => r.total_user_count ?? 0));
    candidates
      .filter((r) => (r.total_user_count ?? 0) >= Math.max(MIN_USERS, topUsers * MIN_SHARE_OF_TOP))
      .sort((a, b) => b.total_listen_count - a.total_listen_count)
      .slice(0, MAX_ALBUMS_PER_ARTIST)
      .forEach((r) => {
        if (albums.has(r.release_group_mbid)) return;
        albums.set(r.release_group_mbid, [
          r.release_group_mbid,
          String(r.release_group.name).slice(0, 200),
          String(r.artist?.name ?? name).slice(0, 200),
          Number(String(r.release_group.date).slice(0, 4)) || 0,
          r.total_listen_count ?? 0,
          hex(r.release_color),
        ]);
      });
    if (++done % 50 === 0) console.log(`${done}/${artists.size} artistes, ${albums.size} albums`);
  }

  // 3. Tri par popularité et écriture
  const sorted = [...albums.values()].sort((a, b) => b[4] - a[4]);
  const catalog = {
    v: 1,
    generatedAt: new Date().toISOString().slice(0, 10),
    source: "ListenBrainz / MusicBrainz (CC0) – https://listenbrainz.org, https://musicbrainz.org",
    fields: ["mbid", "title", "artist", "year", "listens", "color"],
    albums: sorted,
  };
  await writeFile(OUT, JSON.stringify(catalog));
  console.log(`${sorted.length} albums → ${OUT}${skipped ? ` (${skipped} artistes ignorés : relance pour compléter)` : ""}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
