"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { nf } from "@/lib/format";
import { albumArt, type Shape } from "@/lib/tcg/art";
import { coverUrl, useCovers } from "@/lib/tcg/covers";
import { RARITY_LABELS, type Rarity } from "@/lib/tcg/booster";
import type { CatalogAlbum } from "@/lib/tcg/catalog";
import type { LivedAlbum } from "@/lib/tcg/match";

export const RARITY_BORDER = ["border-line", "border-rare", "border-epic", "border-gold"] as const;
export const RARITY_TEXT = ["text-muted", "text-rare", "text-epic", "text-gold"] as const;
export const RARITY_BG = ["bg-line", "bg-rare", "bg-epic", "bg-gold"] as const;

function ShapeEl({ s }: { s: Shape }) {
  switch (s.kind) {
    case "circle":
      return <circle cx={s.cx} cy={s.cy} r={s.r} fill={s.fill} opacity={s.opacity} />;
    case "ring":
      return <circle cx={s.cx} cy={s.cy} r={s.r} fill="none" stroke={s.stroke} strokeWidth={s.width} opacity={s.opacity} />;
    case "rect":
      return <rect x={s.x} y={s.y} width={s.w} height={s.h} fill={s.fill} opacity={s.opacity} transform={`rotate(${s.rot} 50 50)`} />;
    case "path":
      return <path d={s.d} fill="none" stroke={s.stroke} strokeWidth={s.width} strokeLinecap="round" opacity={s.opacity} />;
    case "poly":
      return <polygon points={s.points} fill={s.fill} opacity={s.opacity} />;
  }
}

/** Visuel génératif seul (carré). Les couleurs viennent des données de l'album, d'où les attributs fill. */
function GeneratedArt({ album }: { album: CatalogAlbum }) {
  const id = useId();
  const art = useMemo(() => albumArt(album.mbid, album.color), [album.mbid, album.color]);
  return (
    <svg viewBox="0 0 100 100" className="block aspect-square w-full" aria-hidden>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={art.from} />
          <stop offset="1" stopColor={art.to} />
        </linearGradient>
        <clipPath id={`${id}-clip`}>
          <rect width="100" height="100" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-clip)`}>
        <rect width="100" height="100" fill={`url(#${id}-bg)`} />
        {art.shapes.map((s, k) => (
          <ShapeEl key={k} s={s} />
        ))}
      </g>
    </svg>
  );
}

/**
 * Visuel d'un album (carré) : la vraie pochette si la personne l'a activée, posée sur le visuel
 * généré, qui reste affiché pendant le chargement et si la pochette n'existe pas.
 */
export function AlbumArt({ album, className = "" }: { album: CatalogAlbum; className?: string }) {
  const covers = useCovers();
  const [failed, setFailed] = useState<string | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const showCover = covers && failed !== album.mbid;
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <GeneratedArt album={album} />
      {showCover && (
        // eslint-disable-next-line @next/next/no-img-element -- export statique, image externe facultative
        <img
          src={coverUrl(album.mbid)}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          draggable={false}
          onLoad={() => setLoadedFor(album.mbid)}
          onError={() => setFailed(album.mbid)}
          className={`absolute inset-0 size-full object-cover transition-opacity duration-300 ${loadedFor === album.mbid ? "opacity-100" : "opacity-0"}`}
        />
      )}
    </div>
  );
}

interface Props {
  album: CatalogAlbum;
  rarity: Rarity;
  /** Album présent dans ton historique : variante « Vécu » avec tes chiffres. */
  lived?: LivedAlbum;
  /** Carte non possédée : silhouette grisée. */
  missing?: boolean;
  /** Rang de popularité dans le catalogue (1 = le plus écouté). */
  rank?: number;
  footer?: ReactNode;
  className?: string;
}

export function AlbumCard({ album, rarity, lived, missing, rank, footer, className = "" }: Props) {
  const firstYear = lived && lived.firstDay >= 0 ? new Date(lived.firstDay * 86_400_000).getUTCFullYear() : null;
  return (
    <figure
      className={`relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border-[3px] bg-card p-2 ${
        missing ? "border-line" : RARITY_BORDER[rarity]
      } ${className}`}
      aria-label={`${album.title} – ${album.artist}${missing ? " (non possédée)" : ` · ${RARITY_LABELS[rarity]}`}${lived ? " · Vécu" : ""}`}
    >
      <div className={`relative overflow-hidden rounded-md ${missing ? "opacity-30 grayscale" : ""}`}>
        <AlbumArt album={album} />
        {lived && !missing && (
          <span className="absolute top-1.5 left-1.5 rounded bg-accent px-1.5 py-0.5 text-[9px] font-black tracking-wider text-on-accent">
            VÉCU
          </span>
        )}
        {rank !== undefined && (
          <span className="absolute top-1.5 right-1.5 rounded bg-card-shade px-1.5 py-0.5 text-[9px] font-bold text-cover-text tabular-nums">
            #{nf(rank)}
          </span>
        )}
      </div>
      <figcaption className="mt-1.5 flex flex-1 flex-col gap-px">
        <p className={`truncate text-[13px] leading-tight font-bold ${missing ? "text-dim" : ""}`}>{album.title}</p>
        <p className="truncate text-[11px] text-muted">{album.artist}</p>
        <p className="mt-auto flex items-center justify-between gap-1 pt-1 text-[10px] font-bold uppercase tracking-wide">
          <span className={missing ? "text-dim" : RARITY_TEXT[rarity]}>{missing ? "À trouver" : RARITY_LABELS[rarity]}</span>
          {album.year > 0 && <span className="text-dim">{album.year}</span>}
        </p>
        {lived && !missing && (
          <p className="truncate text-[10px] text-accent">
            Tes {nf(lived.plays)} écoutes{firstYear ? ` · depuis ${firstYear}` : ""}
          </p>
        )}
        {footer}
      </figcaption>
      {rarity === 3 && !missing && (
        <div className="holo-sheen pointer-events-none absolute inset-0 animate-holo rounded-xl" aria-hidden />
      )}
    </figure>
  );
}
