/** Version du format stocké en IndexedDB. À incrémenter si le modèle change. */
export const DATASET_VERSION = 1;

export type ImportMode = "extended" | "basic";

export interface Album {
  name: string; // "" si inconnu (export basique)
  artist: number;
}

export interface Track {
  name: string;
  artist: number;
  album: number;
  uri: string | null; // "spotify:track:…"
}

export interface Episode {
  name: string;
  show: number;
  uri: string | null; // "spotify:episode:…"
}

/** Bits de `Dataset.flags`. */
export const FLAG = {
  SKIPPED: 1, // champ "skipped" de Spotify
  SHUFFLE: 2,
  OFFLINE: 4,
  INCOGNITO: 8,
  VIDEO: 16,
} as const;

/**
 * Format compact en mémoire : tables dédoublonnées + une case par stream
 * dans des typed arrays, triés par `ts` croissant.
 * Aucune donnée d'identification (IP, nom d'utilisateur) n'y figure.
 */
export interface Dataset {
  version: typeof DATASET_VERSION;
  mode: ImportMode;
  /** Fuseau IANA utilisé pour convertir les timestamps. */
  tz: string;
  importedAt: number;

  artists: string[];
  albums: Album[];
  tracks: Track[];
  shows: string[];
  episodes: Episode[];
  platforms: string[];
  countries: string[]; // index 0 = inconnu
  reasons: string[]; // index 0 = inconnu

  /** Fin d'écoute, en secondes « heure murale locale » (lire avec getUTC*). */
  ts: Uint32Array;
  /** ms_played */
  ms: Uint32Array;
  /** ≥ 0 : index de titre ; < 0 : épisode d'index (-1 - item). */
  item: Int32Array;
  platform: Uint8Array;
  country: Uint8Array;
  reasonStart: Uint8Array;
  reasonEnd: Uint8Array;
  flags: Uint8Array;
}

/** Enregistrement brut de l'export « Extended streaming history ». */
export interface RawExtended {
  ts?: unknown;
  ms_played?: unknown;
  platform?: string | null;
  conn_country?: string | null;
  master_metadata_track_name?: string | null;
  master_metadata_album_artist_name?: string | null;
  master_metadata_album_album_name?: string | null;
  spotify_track_uri?: string | null;
  episode_name?: string | null;
  episode_show_name?: string | null;
  spotify_episode_uri?: string | null;
  reason_start?: string | null;
  reason_end?: string | null;
  shuffle?: boolean | null;
  skipped?: boolean | null;
  offline?: boolean | null;
  incognito_mode?: boolean | null;
  // ip_addr, username, audiobook_* … : volontairement jamais lus.
}

/** Enregistrement brut de l'export « Account data » (basique). */
export interface RawBasic {
  endTime?: unknown;
  msPlayed?: unknown;
  artistName?: string | null;
  trackName?: string | null;
  podcastName?: string | null;
  episodeName?: string | null;
}

/** Erreur dont le message est destiné à l'utilisateur. */
export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportError";
  }
}

export interface ImportProgress {
  label: string;
  /** 0 → 1 */
  ratio: number;
}

export interface ImportSummary {
  files: number;
  ignoredFiles: number;
  records: number;
  skippedRecords: number;
  duplicates: number;
}
