import { AppLink } from "@/components/ui/AppLink";
import type { ReactNode } from "react";
import { Cover } from "./Cover";

interface Props {
  /** Lien interne ; sans lien, `onClick` (ou rien) avec `selected` pour l'état actif. */
  href?: string;
  onClick?: () => void;
  selected?: boolean;
  name: string;
  coverName?: string;
  round?: boolean;
  rank?: number;
  sub: ReactNode;
}

/** Carte artiste / album, façon grille Spotify. */
export function MediaCard({ href, onClick, selected, name, coverName = name, round, rank, sub }: Props) {
  const cls = `block min-w-0 rounded-panel p-3 text-left transition-colors hover:bg-hover ${
    selected ? "bg-elev ring-1 ring-accent" : "bg-card"
  }`;
  const body = (
    <>
      <Cover name={coverName} round={round} className="mb-3 w-full text-[38px] shadow-lg shadow-bg/40" />
      <p className="truncate text-[15px] font-bold">{name}</p>
      <p className="truncate text-[13px] text-muted">
        {rank !== undefined && <span className="font-extrabold text-accent">#{rank}</span>}
        {rank !== undefined && " · "}
        {sub}
      </p>
    </>
  );
  if (href) return <AppLink href={href} className={cls}>{body}</AppLink>;
  return (
    <button type="button" onClick={onClick} aria-pressed={selected} className={`${cls} w-full`}>
      {body}
    </button>
  );
}

export function CardGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3.5">{children}</div>;
}
