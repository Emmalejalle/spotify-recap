import { del } from "idb-keyval";

/** Clé IndexedDB de la collection du TCG (module sans dépendance, pour éviter les imports circulaires). */
export const TCG_KEY = "spotify-recap:tcg";

export async function clearTcg(): Promise<void> {
  await del(TCG_KEY);
}
