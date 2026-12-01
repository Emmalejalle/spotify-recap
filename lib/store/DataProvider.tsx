"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { browserTimeZone } from "@/lib/parse/time";
import type { Dataset, ImportProgress, ImportSummary } from "@/lib/parse/types";
import type { WorkerRequest, WorkerResponse } from "@/lib/parse/messages";
import { buildIndex, type StatsIndex } from "@/lib/stats/derive";
import { clearDataset, loadDataset, saveDataset } from "./persist";

type Status = "loading" | "empty" | "importing" | "ready";

interface DataContextValue {
  status: Status;
  dataset: Dataset | null;
  /** Index dérivé, calculé une fois par dataset. */
  index: StatsIndex | null;
  progress: ImportProgress | null;
  error: string | null;
  summary: ImportSummary | null;
  /** true si le dernier import n'a pas pu être enregistré dans IndexedDB. */
  persistFailed: boolean;
  importFiles: (files: File[]) => void;
  cancelImport: () => void;
  clear: () => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [persistFailed, setPersistFailed] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  const index = useMemo(() => (dataset ? buildIndex(dataset) : null), [dataset]);

  useEffect(() => {
    let alive = true;
    loadDataset()
      .catch(() => null)
      .then((ds) => {
        if (!alive) return;
        setDataset(ds);
        setStatus(ds ? "ready" : "empty");
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => () => workerRef.current?.terminate(), []);

  const cancelImport = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
    setProgress(null);
    setStatus((s) => (s === "importing" ? "empty" : s));
  }, []);

  const importFiles = useCallback((files: File[]) => {
    workerRef.current?.terminate();
    const worker = new Worker(new URL("../parse/worker.ts", import.meta.url), { type: "module" });
    workerRef.current = worker;
    setError(null);
    setSummary(null);
    setProgress({ label: "Préparation…", ratio: 0 });
    setStatus("importing");

    worker.onmessage = async (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      if (msg.type === "progress") {
        setProgress({ label: msg.label, ratio: msg.ratio });
        return;
      }
      worker.terminate();
      workerRef.current = null;
      setProgress(null);
      if (msg.type === "error") {
        setError(msg.message);
        setStatus("empty");
        return;
      }
      let failed = false;
      try {
        await saveDataset(msg.dataset);
      } catch {
        failed = true; // navigation privée, quota… : on continue en mémoire
      }
      setPersistFailed(failed);
      setSummary(msg.summary);
      setDataset(msg.dataset);
      setStatus("ready");
    };
    worker.onerror = () => {
      worker.terminate();
      workerRef.current = null;
      setProgress(null);
      setError("Erreur inattendue pendant l'import. Réessaie, ou essaie avec un autre navigateur.");
      setStatus("empty");
    };

    const request: WorkerRequest = {
      files: files.map((f) => ({ name: f.name, data: f })),
      tz: browserTimeZone(),
    };
    worker.postMessage(request);
  }, []);

  const clear = useCallback(async () => {
    await clearDataset().catch(() => {});
    setDataset(null);
    setSummary(null);
    setError(null);
    setStatus("empty");
  }, []);

  return (
    <DataContext.Provider
      value={{ status, dataset, index, progress, error, summary, persistFailed, importFiles, cancelImport, clear }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData doit être utilisé dans <DataProvider>");
  return ctx;
}
