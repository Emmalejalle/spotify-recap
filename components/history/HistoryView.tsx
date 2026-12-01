"use client";

import { AppLink } from "@/components/ui/AppLink";
import { useEffect, useState, type ReactNode } from "react";
import { Paged } from "@/components/ui/Paged";
import { PlayList } from "@/components/ui/PlayList";
import { Empty } from "@/components/ui/Section";
import { dayToIso, fmtDay, fmtDuration, periodLabel, plural } from "@/lib/format";
import { useLinks } from "@/lib/period";
import { filterHistory, type HistoryFilter } from "@/lib/stats/history";
import { periodKey, rangeOf } from "@/lib/stats/range";
import { useData } from "@/lib/store/DataProvider";

export function HistoryView() {
  const { dataset: ds, index: ix } = useData();
  const links = useLinks();
  const [input, setInput] = useState("");
  const [q, setQ] = useState("");
  const [playsOnly, setPlaysOnly] = useState(false);
  const [skippedOnly, setSkippedOnly] = useState(false);

  // Filtre texte appliqué après une courte pause de frappe.
  useEffect(() => {
    const t = setTimeout(() => setQ(input), 150);
    return () => clearTimeout(t);
  }, [input]);

  if (!ds || !ix) return null;
  const [lo, hi] = rangeOf(ix, links.period);
  const filter: HistoryFilter = { q, playsOnly, skippedOnly };
  const rows = filterHistory(ix, lo, hi, filter);
  const key = `${periodKey(links.period)}:${q}:${playsOnly}:${skippedOnly}`;

  return (
    <>
      <div className="mt-2.5 mb-3 flex flex-wrap items-baseline gap-x-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Historique d’écoute</h1>
        <span className="text-[13px] text-muted">
          {periodLabel(links.period)} · {plural(hi - lo, "lancement", "lancements")}
        </span>
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <input
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Filtrer : titre, artiste, album, podcast…"
          aria-label="Filtrer l’historique"
          spellCheck={false}
          className="w-full rounded border border-transparent bg-elev px-3 py-2.5 outline-none placeholder:text-muted focus:border-dim sm:w-80"
        />
        <Check checked={playsOnly} onChange={setPlaysOnly}>
          Seulement les écoutes ≥ 30 s
        </Check>
        {ds.mode === "extended" && (
          <Check checked={skippedOnly} onChange={setSkippedOnly}>
            Seulement les titres passés
          </Check>
        )}
      </div>

      {rows.length === 0 ? (
        <Empty>{hi > lo ? "Aucun résultat." : undefined}</Empty>
      ) : (
        <>
          <p className="text-[13px] text-muted">{plural(rows.length, "résultat", "résultats")}</p>
          <Paged key={key} total={rows.length}>
            {(limit) => <DayGroups rows={rows.subarray(0, limit)} />}
          </Paged>
        </>
      )}
    </>
  );
}

/** Regroupe les lignes affichées par jour (elles sont déjà triées, plus récent d'abord). */
function DayGroups({ rows }: { rows: Int32Array }) {
  const { dataset: ds, index: ix } = useData();
  const links = useLinks();
  if (!ds || !ix) return null;
  const groups: ReactNode[] = [];
  let start = 0;
  while (start < rows.length) {
    const day = ix.day[rows[start]];
    let end = start;
    let ms = 0;
    while (end < rows.length && ix.day[rows[end]] === day) ms += ds.ms[rows[end++]];
    groups.push(
      <section key={day}>
        <AppLink
          href={links.day(dayToIso(day))}
          className="mt-5 mb-1.5 flex items-baseline gap-2.5 text-base font-extrabold hover:underline"
        >
          {fmtDay(day, true)}
          <span className="text-[13px] font-medium text-muted">
            {plural(end - start, "lancement", "lancements")} · {fmtDuration(ms)}
          </span>
        </AppLink>
        <PlayList indices={rows.subarray(start, end)} />
      </section>,
    );
    start = end;
  }
  return <>{groups}</>;
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-1.5 text-[13px] text-muted">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 accent-accent"
      />
      {children}
    </label>
  );
}

