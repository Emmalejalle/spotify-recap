"use client";

import { useRef, useState, type DragEvent } from "react";

interface Props {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
}

export function Dropzone({ onFiles, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    if (disabled) return;
    const files = Array.from(e.dataTransfer.files);
    if (files.length) onFiles(files);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={handleDrop}
      className={`flex flex-col items-center gap-4 rounded-panel border-2 border-dashed px-6 py-12 text-center transition-colors ${
        over ? "border-accent bg-elev" : "border-line bg-card"
      } ${disabled ? "opacity-60" : ""}`}
    >
      <svg viewBox="0 0 24 24" width="40" height="40" className="fill-muted" aria-hidden>
        <path d="M12 3 6.5 8.5l1.4 1.4L11 6.8V16h2V6.8l3.1 3.1 1.4-1.4L12 3ZM5 18v2h14v-2H5Z" />
      </svg>
      <div>
        <p className="text-lg font-bold">Dépose ton export Spotify ici</p>
        <p className="text-muted">
          my_spotify_data.zip, ou les fichiers Streaming_History_Audio_*.json
        </p>
      </div>
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="rounded-full bg-accent px-7 py-3 font-bold text-on-accent transition hover:scale-105 hover:bg-accent disabled:pointer-events-none"
      >
        Choisir un fichier
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".zip,.json,application/zip,application/json"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </div>
  );
}
