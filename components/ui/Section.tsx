import { AppLink } from "@/components/ui/AppLink";
import type { ReactNode } from "react";

interface Props {
  title: ReactNode;
  sub?: ReactNode;
  moreHref?: string;
  moreLabel?: string;
  children: ReactNode;
}

export function Section({ title, sub, moreHref, moreLabel = "Tout afficher", children }: Props) {
  return (
    <section className="mt-8">
      <div className="mb-3.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-2xl font-extrabold tracking-tight">{title}</h2>
        {sub && <span className="text-[13px] text-muted">{sub}</span>}
        {moreHref && (
          <AppLink href={moreHref} className="ml-auto text-[13px] font-bold text-muted hover:text-text hover:underline">
            {moreLabel}
          </AppLink>
        )}
      </div>
      {children}
    </section>
  );
}

export function Panel({ title, note, aside, children }: { title: ReactNode; note?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-panel bg-card px-5 py-[18px]">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-2">
        <h3 className="text-[15px] font-bold">{title}</h3>
        {note && <span className="text-[13px] text-muted">· {note}</span>}
        {aside && <span className="ml-auto text-[13px] text-text tabular-nums">{aside}</span>}
      </div>
      {children}
    </div>
  );
}

export function Empty({ children = "Aucune écoute sur cette période." }: { children?: ReactNode }) {
  return <p className="py-16 text-center text-muted">{children}</p>;
}
