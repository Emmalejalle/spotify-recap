import type { Dataset } from "@/lib/parse/types";

/** Règle Spotify : un stream compte comme « écoute » à partir de 30 s. */
export const MIN_PLAY_MS = 30_000;

export const isPlay = (ms: number): boolean => ms >= MIN_PLAY_MS;

/** Raison de fin qui signifie « titre passé ». */
export const SKIP_REASON = "fwdbtn";
/** Raison de fin qui signifie « écouté jusqu'au bout ». */
export const DONE_REASON = "trackdone";

/** Index de la raison « passé » dans la table du dataset (-1 si absente). */
export const skipReasonId = (ds: Dataset): number => ds.reasons.indexOf(SKIP_REASON);

export const isSkipped = (ds: Dataset, i: number, skipId = skipReasonId(ds)): boolean =>
  skipId >= 0 && ds.reasonEnd[i] === skipId;
