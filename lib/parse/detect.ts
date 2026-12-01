export type FileKind = "extended" | "basic" | "ignored";

export interface FileClass {
  kind: FileKind;
  video: boolean;
}

const IGNORED: FileClass = { kind: "ignored", video: false };

export function baseName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
}

/**
 * Classe un fichier d'après son nom. Le contenu est revérifié au parsing
 * (c'est la forme des enregistrements qui fait foi).
 */
export function classifyFile(path: string): FileClass {
  const name = baseName(path);
  if (name.startsWith("._") || path.includes("__MACOSX")) return IGNORED;
  if (!/\.json$/i.test(name)) return IGNORED;
  if (/^Streaming_History_Video_/i.test(name)) return { kind: "extended", video: true };
  if (/^Streaming_History_Audio_/i.test(name)) return { kind: "extended", video: false };
  if (/^endsong_\d+\.json$/i.test(name)) return { kind: "extended", video: false };
  if (/^StreamingHistory/i.test(name)) return { kind: "basic", video: false };
  return IGNORED;
}

export const isZipName = (name: string) => /\.zip$/i.test(name);
