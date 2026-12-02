import { del } from "idb-keyval";

/** Clés IndexedDB du TCG (module sans dépendance, pour éviter les imports circulaires). */
export const TCG_KEY = "spotify-recap:tcg";
export const COVERS_KEY = "spotify-recap:tcg-covers";

export async function clearTcg(): Promise<void> {
  await Promise.all([del(TCG_KEY), del(COVERS_KEY)]);
}
