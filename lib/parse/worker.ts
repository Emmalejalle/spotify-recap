import type { WorkerRequest, WorkerResponse } from "./messages";
import { datasetBuffers, importFiles } from "./pipeline";
import { ImportError } from "./types";

const send = (msg: WorkerResponse, transfer: Transferable[] = []) => self.postMessage(msg, { transfer });

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { files, tz } = event.data;
  let last = 0;
  try {
    const { dataset, summary } = await importFiles(files, tz, (p) => {
      const now = performance.now();
      if (now - last < 50 && p.ratio < 1) return; // pas plus de ~20 messages/s
      last = now;
      send({ type: "progress", ...p });
    });
    send({ type: "done", dataset, summary }, datasetBuffers(dataset));
  } catch (err) {
    console.error(err);
    send({
      type: "error",
      message:
        err instanceof ImportError
          ? err.message
          : "Erreur inattendue pendant l'import. Le fichier est peut-être trop volumineux ou endommagé.",
    });
  }
};
