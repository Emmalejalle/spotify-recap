import Link from "next/link";
import type { ReactNode } from "react";
import { Cover } from "./Cover";

interface Props {
  href: string;
  name: string;
  coverName?: string;
  round?: boolean;
  rank?: number;
  sub: ReactNode;
}

/** Carte artiste / album, façon grille Spotify. */
export function MediaCard({ href, name, coverName = name, round, rank, sub }: Props) {
  return (
    <Link href={href} className="block min-w-0 rounded-panel bg-card p-3 transition-colors hover:bg-hover">
      <Cover name={coverName} round={round} className="mb-3 w-full text-[38px] shadow-lg shadow-bg/40" />
      <p className="truncate text-[15px] font-bold">{name}</p>
      <p className="truncate text-[13px] text-muted">
        {rank !== undefined && <span className="font-extrabold text-accent">#{rank}</span>}
        {rank !== undefined && " · "}
        {sub}
      </p>
    </Link>
  );
}

export function CardGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3.5">{children}</div>;
}
