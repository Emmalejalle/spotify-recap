import { del } from "idb-keyval";

/** Clé IndexedDB de la collection du TCG (module sans dépendance, pour éviter les imports circulaires). */
export const TCG_KEY = "spotify-recap:tcg";
/** Ancien réglage des pochettes, effacé avec le reste. */
const OLD_COVERS_KEY = "spotify-recap:tcg-covers";

export async function clearTcg(): Promise<void> {
  await Promise.all([del(TCG_KEY), del(OLD_COVERS_KEY)]);
}
