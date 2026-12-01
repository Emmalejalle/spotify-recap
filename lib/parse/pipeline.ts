import JSZip from "jszip";
import { baseName, classifyFile, isZipName, type FileClass } from "./detect";
import { DatasetBuilder } from "./normalize";
import { ImportError, type Dataset, type ImportProgress, type ImportSummary } from "./types";

export interface InputFile {
  name: string;
  data: Blob | Uint8Array | ArrayBuffer;
}

interface HistoryFile extends FileClass {
  name: string;
  text: string;
}

type OnProgress = (p: ImportProgress) => void;

const READ_SHARE = 0.6; // part de la barre consacrée à la lecture/décompression
const PARSE_SHARE = 0.35;

async function toText(data: InputFile["data"]): Promise<string> {
  if (data instanceof Blob) return data.text();
  return new TextDecoder().decode(data);
}

const UNSUPPORTED =
  "Format non pris en charge : dépose le fichier .zip de ton export Spotify, " +
  "ou les fichiers Streaming_History_Audio_*.json qu'il contient.";

/** Étape 1 : décompresse et ne garde que les fichiers d'historique. */
export async function collectHistoryFiles(
  inputs: InputFile[],
  onProgress: OnProgress = () => {},
): Promise<{ files: HistoryFile[]; ignored: number }> {
  if (inputs.length === 0) throw new ImportError("Aucun fichier sélectionné.");
  const files: HistoryFile[] = [];
  let ignored = 0;

  for (let k = 0; k < inputs.length; k++) {
    const input = inputs[k];
    const base = k / inputs.length;
    const span = 1 / inputs.length;

    if (isZipName(input.name)) {
      let zip: JSZip;
      try {
        zip = await JSZip.loadAsync(input.data);
      } catch {
        throw new ImportError(
          `Impossible d'ouvrir « ${input.name} ». Le zip est peut-être incomplet ou corrompu : ` +
            "retélécharge-le depuis Spotify.",
        );
      }
      const entries = Object.values(zip.files).filter((f) => !f.dir);
      const wanted = entries.filter((f) => classifyFile(f.name).kind !== "ignored");
      ignored += entries.length - wanted.length;
      for (let i = 0; i < wanted.length; i++) {
        const entry = wanted[i];
        const text = await entry.async("string", (meta) => {
          const r = base + span * ((i + meta.percent / 100) / wanted.length);
          onProgress({ label: `Décompression de ${baseName(entry.name)}`, ratio: r * READ_SHARE });
        });
        files.push({ name: baseName(entry.name), text, ...classifyFile(entry.name) });
      }
    } else {
      const cls = classifyFile(input.name);
      if (cls.kind === "ignored") {
        if (!/\.json$/i.test(input.name) && inputs.length === 1) throw new ImportError(UNSUPPORTED);
        ignored++;
        continue;
      }
      onProgress({ label: `Lecture de ${input.name}`, ratio: base * READ_SHARE });
      files.push({ name: input.name, text: await toText(input.data), ...cls });
    }
  }

  if (files.length === 0) {
    throw new ImportError(
      inputs.some((i) => isZipName(i.name))
        ? "Ce zip ne contient pas d'historique d'écoute. Vérifie qu'il s'agit bien de ton export Spotify " +
            "(my_spotify_data.zip)."
        : UNSUPPORTED,
    );
  }
  return { files, ignored };
}

/** Pipeline complet : fichiers déposés → Dataset normalisé. */
export async function importFiles(
  inputs: InputFile[],
  tz: string,
  onProgress: OnProgress = () => {},
): Promise<{ dataset: Dataset; summary: ImportSummary }> {
  const { files, ignored } = await collectHistoryFiles(inputs, onProgress);

  const builder = new DatasetBuilder(tz);
  let records = 0;
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    onProgress({ label: `Analyse de ${f.name}`, ratio: READ_SHARE + PARSE_SHARE * (i / files.length) });
    let data: unknown;
    try {
      data = JSON.parse(f.text);
    } catch {
      throw new ImportError(`Le fichier « ${f.name} » n'est pas un JSON valide (fichier tronqué ?).`);
    }
    f.text = ""; // libère la mémoire au fur et à mesure
    if (Array.isArray(data)) records += data.length;
    builder.addFile(f.name, data, f.video);
  }

  onProgress({ label: "Indexation des écoutes", ratio: READ_SHARE + PARSE_SHARE });
  const { dataset, duplicates } = builder.build();
  onProgress({ label: "Terminé", ratio: 1 });

  return {
    dataset,
    summary: {
      files: files.length,
      ignoredFiles: ignored,
      records,
      skippedRecords: builder.skippedRecords,
      duplicates,
    },
  };
}

/** Les buffers à transférer (sans copie) entre le worker et la page. */
export function datasetBuffers(ds: Dataset): ArrayBuffer[] {
  return [ds.ts, ds.ms, ds.item, ds.platform, ds.country, ds.reasonStart, ds.reasonEnd, ds.flags].map(
    (a) => a.buffer as ArrayBuffer,
  );
}
