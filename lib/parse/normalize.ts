import { createLocalizer, parseUtc } from "./time";
import { PLATFORM_GROUPS, platformGroup } from "./platform";
import {
  DATASET_VERSION,
  FLAG,
  ImportError,
  type Album,
  type Dataset,
  type Episode,
  type RawBasic,
  type RawExtended,
  type Track,
} from "./types";

const UINT8_MAX = 255;

/** Table de chaînes dédoublonnées. */
class StringTable {
  readonly list: string[];
  private readonly ids = new Map<string, number>();

  constructor(initial: string[] = []) {
    this.list = [];
    for (const s of initial) this.id(s);
  }

  id(value: string): number {
    let id = this.ids.get(value);
    if (id === undefined) {
      id = this.list.length;
      this.list.push(value);
      this.ids.set(value, id);
    }
    return id;
  }

  /** Comme id() mais plafonné pour tenir dans un Uint8 (repli sur l'index 0). */
  id8(value: string): number {
    const known = this.ids.get(value);
    if (known !== undefined) return known;
    return this.list.length > UINT8_MAX ? 0 : this.id(value);
  }
}

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : NaN);

/**
 * Construit un Dataset à partir des fichiers JSON bruts, fichier par fichier.
 * Seuls les champs utiles sont lus : l'adresse IP et le nom d'utilisateur
 * ne sont jamais copiés.
 */
export class DatasetBuilder {
  private readonly localize: (utcMs: number) => number;

  private readonly artists = new StringTable();
  private readonly shows = new StringTable();
  private readonly countries = new StringTable([""]);
  private readonly reasons = new StringTable([""]);
  private readonly albums: Album[] = [];
  private readonly albumIds = new Map<string, number>();
  private readonly tracks: Track[] = [];
  private readonly trackIds = new Map<string, number>();
  private readonly episodes: Episode[] = [];
  private readonly episodeIds = new Map<string, number>();

  private readonly ts: number[] = [];
  private readonly ms: number[] = [];
  private readonly item: number[] = [];
  private readonly platform: number[] = [];
  private readonly country: number[] = [];
  private readonly reasonStart: number[] = [];
  private readonly reasonEnd: number[] = [];
  private readonly flags: number[] = [];

  /** Les exports basiques sont gardés de côté : utilisés seulement s'il n'y a pas d'Extended. */
  private readonly basicFiles: RawBasic[][] = [];

  skippedRecords = 0;

  constructor(readonly tz: string) {
    this.localize = createLocalizer(tz);
  }

  get extendedCount(): number {
    return this.ts.length;
  }

  /** Ajoute le contenu d'un fichier, en détectant le format d'après les enregistrements. */
  addFile(name: string, data: unknown, video: boolean): void {
    if (!Array.isArray(data)) {
      throw new ImportError(`Le fichier « ${name} » n'a pas le format attendu (liste d'écoutes).`);
    }
    const sample = data.find((r) => r && typeof r === "object") as Record<string, unknown> | undefined;
    if (!sample) return; // fichier vide
    if ("ts" in sample) this.addExtended(data as RawExtended[], video);
    else if ("endTime" in sample) this.basicFiles.push(data as RawBasic[]);
    else throw new ImportError(`Le fichier « ${name} » n'a pas le format d'un historique Spotify.`);
  }

  addExtended(records: RawExtended[], video = false): void {
    for (const r of records) {
      const utc = parseUtc(r?.ts);
      const ms = num(r?.ms_played);
      if (Number.isNaN(utc) || Number.isNaN(ms) || ms < 0) {
        this.skippedRecords++;
        continue;
      }

      let item: number;
      const trackName = str(r.master_metadata_track_name);
      const episodeName = str(r.episode_name);
      if (trackName) {
        item = this.trackId(
          trackName,
          str(r.master_metadata_album_artist_name),
          str(r.master_metadata_album_album_name),
          str(r.spotify_track_uri) || null,
        );
      } else if (episodeName) {
        item = -1 - this.episodeId(episodeName, str(r.episode_show_name), str(r.spotify_episode_uri) || null);
      } else {
        // Livre audio, publicité ou entrée vide : hors périmètre.
        this.skippedRecords++;
        continue;
      }

      let f = 0;
      if (r.skipped === true) f |= FLAG.SKIPPED;
      if (r.shuffle === true) f |= FLAG.SHUFFLE;
      if (r.offline === true) f |= FLAG.OFFLINE;
      if (r.incognito_mode === true) f |= FLAG.INCOGNITO;
      if (video) f |= FLAG.VIDEO;

      const country = str(r.conn_country).toUpperCase();
      this.push(
        utc,
        ms,
        item,
        platformGroup(r.platform),
        country && country !== "ZZ" ? this.countries.id8(country) : 0,
        this.reasons.id8(str(r.reason_start)),
        this.reasons.id8(str(r.reason_end)),
        f,
      );
    }
  }

  private addBasic(records: RawBasic[]): void {
    const other = PLATFORM_GROUPS.indexOf("Autre");
    for (const r of records) {
      const utc = parseUtc(r?.endTime);
      const ms = num(r?.msPlayed);
      if (Number.isNaN(utc) || Number.isNaN(ms) || ms < 0) {
        this.skippedRecords++;
        continue;
      }
      let item: number;
      const episodeName = str(r.episodeName);
      const trackName = str(r.trackName);
      if (episodeName) item = -1 - this.episodeId(episodeName, str(r.podcastName), null);
      else if (trackName) item = this.trackId(trackName, str(r.artistName), "", null);
      else {
        this.skippedRecords++;
        continue;
      }
      this.push(utc, ms, item, other, 0, 0, 0, 0);
    }
  }

  private push(
    utc: number,
    ms: number,
    item: number,
    platform: number,
    country: number,
    rs: number,
    re: number,
    flags: number,
  ): void {
    this.ts.push(this.localize(utc));
    this.ms.push(Math.min(Math.round(ms), 0xffffffff));
    this.item.push(item);
    this.platform.push(platform);
    this.country.push(country);
    this.reasonStart.push(rs);
    this.reasonEnd.push(re);
    this.flags.push(flags);
  }

  private trackId(name: string, artistName: string, albumName: string, uri: string | null): number {
    const key = uri ?? `${name}\u0000${artistName}\u0000${albumName}`;
    let id = this.trackIds.get(key);
    if (id === undefined) {
      const artist = this.artists.id(artistName || "Artiste inconnu");
      const albumKey = `${albumName}\u0000${artist}`;
      let album = this.albumIds.get(albumKey);
      if (album === undefined) {
        album = this.albums.length;
        this.albums.push({ name: albumName, artist });
        this.albumIds.set(albumKey, album);
      }
      id = this.tracks.length;
      this.tracks.push({ name, artist, album, uri });
      this.trackIds.set(key, id);
    }
    return id;
  }

  private episodeId(name: string, showName: string, uri: string | null): number {
    const key = uri ?? `${name}\u0000${showName}`;
    let id = this.episodeIds.get(key);
    if (id === undefined) {
      id = this.episodes.length;
      this.episodes.push({ name, show: this.shows.id(showName || "Podcast inconnu"), uri });
      this.episodeIds.set(key, id);
    }
    return id;
  }

  /** Trie, dédoublonne et produit le Dataset final. */
  build(): { dataset: Dataset; duplicates: number } {
    const mode = this.ts.length > 0 ? "extended" : "basic";
    if (mode === "basic") for (const file of this.basicFiles) this.addBasic(file);
    this.basicFiles.length = 0;

    const n = this.ts.length;
    if (n === 0) {
      throw new ImportError("Aucune écoute trouvée dans les fichiers fournis.");
    }

    const { ts, ms, item } = this;
    const order = new Uint32Array(n);
    for (let i = 0; i < n; i++) order[i] = i;
    order.sort((a, b) => ts[a] - ts[b] || item[a] - item[b] || ms[a] - ms[b]);

    // Dédoublonnage : plusieurs fichiers peuvent se recouper.
    const keep: number[] = [];
    for (let j = 0; j < n; j++) {
      const i = order[j];
      const prev = keep.length ? keep[keep.length - 1] : -1;
      if (prev >= 0 && ts[prev] === ts[i] && item[prev] === item[i] && ms[prev] === ms[i]) continue;
      keep.push(i);
    }

    const m = keep.length;
    const out = {
      ts: new Uint32Array(m),
      ms: new Uint32Array(m),
      item: new Int32Array(m),
      platform: new Uint8Array(m),
      country: new Uint8Array(m),
      reasonStart: new Uint8Array(m),
      reasonEnd: new Uint8Array(m),
      flags: new Uint8Array(m),
    };
    for (let j = 0; j < m; j++) {
      const i = keep[j];
      out.ts[j] = ts[i];
      out.ms[j] = ms[i];
      out.item[j] = item[i];
      out.platform[j] = this.platform[i];
      out.country[j] = this.country[i];
      out.reasonStart[j] = this.reasonStart[i];
      out.reasonEnd[j] = this.reasonEnd[i];
      out.flags[j] = this.flags[i];
    }

    return {
      duplicates: n - m,
      dataset: {
        version: DATASET_VERSION,
        mode,
        tz: this.tz,
        importedAt: Date.now(),
        artists: this.artists.list,
        albums: this.albums,
        tracks: this.tracks,
        shows: this.shows.list,
        episodes: this.episodes,
        platforms: [...PLATFORM_GROUPS],
        countries: this.countries.list,
        reasons: this.reasons.list,
        ...out,
      },
    };
  }
}
