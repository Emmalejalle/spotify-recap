const PATHS = {
  home: "M12.5 3.25a1 1 0 0 0-1 0L3 8.16V21h6v-7h6v7h6V8.16l-8.5-4.91z",
  tracks: "M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z",
  artists: "M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0 2c-4.42 0-8 2.24-8 5v3h16v-3c0-2.76-3.58-5-8-5z",
  albums:
    "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 13.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7zm0-5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z",
  history:
    "M13 3a9 9 0 0 0-9 9H1l4 4 4-4H6a7 7 0 1 1 2.05 4.95l-1.42 1.42A9 9 0 1 0 13 3zm-1 5v5l4.25 2.52.77-1.28-3.52-2.09V8H12z",
  habits: "M3 13h4v8H3v-8zm7-6h4v14h-4V7zm7-4h4v18h-4V3z",
  years:
    "M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V9h14v11z",
  podcasts:
    "M12 1a9 9 0 0 0-9 9v7a3 3 0 0 0 3 3h3v-8H5v-2a7 7 0 0 1 14 0v2h-4v8h3a3 3 0 0 0 3-3v-7a9 9 0 0 0-9-9z",
  library:
    "M3 22a1 1 0 0 1-1-1V3a1 1 0 0 1 2 0v18a1 1 0 0 1-1 1zM15.5 2.13A1 1 0 0 0 14 3v18a1 1 0 0 0 1.5.87l7-4a1 1 0 0 0 0-1.74l-7-4zM8 22a1 1 0 0 1-1-1V3a1 1 0 0 1 2 0v18a1 1 0 0 1-1 1z",
  back: "M15.03 3.47a.75.75 0 0 1 0 1.06L8.56 12l6.47 6.47a.75.75 0 1 1-1.06 1.06L6.44 12l7.53-7.53a.75.75 0 0 1 1.06 0z",
  forward: "M8.97 3.47a.75.75 0 0 0 0 1.06L15.44 12l-6.47 6.47a.75.75 0 1 0 1.06 1.06L17.56 12 10.03 4.47a.75.75 0 0 0-1.06 0z",
  play: "M7 4.5a.9.9 0 0 1 1.35-.78l12.1 7.02a.9.9 0 0 1 0 1.56L8.35 19.3A.9.9 0 0 1 7 18.52V4.5z",
  prev: "M5 4a1 1 0 0 1 1 1v6.2l11.5-6.65a1 1 0 0 1 1.5.86v13.18a1 1 0 0 1-1.5.86L6 12.8V19a1 1 0 0 1-2 0V5a1 1 0 0 1 1-1z",
  next: "M19 4a1 1 0 0 0-1 1v6.2L6.5 4.55A1 1 0 0 0 5 5.41v13.18a1 1 0 0 0 1.5.86L18 12.8V19a1 1 0 0 0 2 0V5a1 1 0 0 0-1-1z",
  shuffle:
    "M17.6 3.3a.75.75 0 0 1 1.05 0l2.5 2.5a.75.75 0 0 1 0 1.06l-2.5 2.5a.75.75 0 1 1-1.06-1.06l1.22-1.22H17a3 3 0 0 0-2.5 1.34l-5.4 8.1A4.5 4.5 0 0 1 5.35 18.5H3a.75.75 0 0 1 0-1.5h2.35a3 3 0 0 0 2.5-1.34l5.4-8.1A4.5 4.5 0 0 1 17 5.58h1.8l-1.2-1.22a.75.75 0 0 1 0-1.06z",
  repeat:
    "M3 8.5A4.5 4.5 0 0 1 7.5 4h9A4.5 4.5 0 0 1 21 8.5v5a4.5 4.5 0 0 1-4.5 4.5h-3.2l1.23 1.22a.75.75 0 1 1-1.06 1.06L10.94 17.75l2.53-2.53a.75.75 0 0 1 1.06 1.06l-1.22 1.22h3.19a3 3 0 0 0 3-3v-5a3 3 0 0 0-3-3h-9a3 3 0 0 0-3 3v5a3 3 0 0 0 3 3H9V18H7.5A4.5 4.5 0 0 1 3 13.5v-5z",
  external: "M14 3h7v7h-2V6.41l-8.29 8.3-1.42-1.42L17.59 5H14V3zM5 5h6v2H5v12h12v-6h2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z",
  trash: "M9 3h6l1 2h4v2H4V5h4l1-2zm-3 6h12l-1 12H7L6 9z",
  friends:
    "M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm7.5 0a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM9 14c-3.87 0-7 2-7 4.5V21h14v-2.5C16 16 12.87 14 9 14zm7.5 0c-.6 0-1.17.05-1.71.15A5.6 5.6 0 0 1 18 18.5V21h4v-2.5c0-2.5-2.46-4.5-5.5-4.5z",
  cards: "M4 6.5 13.2 3a1.5 1.5 0 0 1 1.94.86l4.6 12.1a1.5 1.5 0 0 1-.87 1.94L9.7 21.4a1.5 1.5 0 0 1-1.94-.87L3.14 8.44A1.5 1.5 0 0 1 4 6.5zm16.3 1.8.9 2.4a1.5 1.5 0 0 1-.88 1.93l-.3.12-1.7-4.47h.04a1.5 1.5 0 0 1 1.94.02z",
  badge: "M12 2 9.5 7.1 4 7.9l4 3.9-.9 5.5L12 14.7l4.9 2.6-.9-5.5 4-3.9-5.5-.8L12 2zM7 18.5V22l5-2 5 2v-3.5l-5-2.6-5 2.6z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "size-6" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 fill-current ${className}`} aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Logo de l'appli (barres d'égaliseur) — volontairement différent du logo Spotify. */
export function Logo({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-accent" />
      <rect x="7" y="14" width="3.5" height="11" rx="1.5" className="fill-on-accent" />
      <rect x="12.5" y="8" width="3.5" height="17" rx="1.5" className="fill-on-accent" />
      <rect x="18" y="11" width="3.5" height="14" rx="1.5" className="fill-on-accent" />
      <rect x="23.5" y="17" width="3.5" height="8" rx="1.5" className="fill-on-accent" />
    </svg>
  );
}
