import type { ReactNode } from "react";
import { Cover, heroFrom } from "./Cover";

interface Props {
  label: string;
  title: string;
  coverName: string;
  round?: boolean;
  meta?: ReactNode;
  action?: ReactNode;
}

/** En-tête des pages détail : grande pochette, type, titre, méta. */
export function DetailHero({ label, title, coverName, round, meta, action }: Props) {
  return (
    <header
      className={`-mx-4 mb-5 flex flex-col items-start gap-6 bg-linear-to-b ${heroFrom(
        coverName,
      )} to-panel px-4 pt-6 pb-7 md:-mx-6 md:flex-row md:items-end md:px-6 md:pt-8`}
    >
      <Cover
        name={coverName}
        round={round}
        className="size-36 text-5xl shadow-2xl shadow-bg/50 md:size-48 md:text-[56px]"
      />
      <div className="min-w-0">
        <p className="text-[13px] font-bold">{label}</p>
        <h1 className="my-1.5 text-[clamp(32px,6vw,76px)] leading-none font-black tracking-tighter break-words">
          {title}
        </h1>
        {meta && <p className="text-sm">{meta}</p>}
        {action}
      </div>
    </header>
  );
}

/** Bouton « Ouvrir dans Spotify » (lien externe, rien n'est chargé depuis Spotify). */
export function OpenInSpotify({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-4 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 font-extrabold text-on-accent transition hover:scale-105"
    >
      ▶ Ouvrir dans Spotify
    </a>
  );
}
