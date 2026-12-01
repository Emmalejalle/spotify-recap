import { del, get, set } from "idb-keyval";
import { DATASET_VERSION, type Dataset } from "@/lib/parse/types";

const KEY = "spotify-recap:dataset";

/** Le dataset (sans IP ni identifiant) est stocké tel quel : IndexedDB sait cloner les typed arrays. */
export async function saveDataset(ds: Dataset): Promise<void> {
  await set(KEY, ds);
}

export async function loadDataset(): Promise<Dataset | null> {
  const ds = await get<Dataset>(KEY);
  if (!ds || ds.version !== DATASET_VERSION) return null;
  return ds;
}

export async function clearDataset(): Promise<void> {
  await del(KEY);
}
