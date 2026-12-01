import type { InputFile } from "./pipeline";
import type { Dataset, ImportProgress, ImportSummary } from "./types";

/** Message envoyé au worker d'import. */
export interface WorkerRequest {
  files: InputFile[];
  tz: string;
}

/** Messages renvoyés par le worker d'import. */
export type WorkerResponse =
  | ({ type: "progress" } & ImportProgress)
  | { type: "done"; dataset: Dataset; summary: ImportSummary }
  | { type: "error"; message: string };
