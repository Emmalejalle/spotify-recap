"use client";

import { AppLink } from "@/components/ui/AppLink";
import { Empty } from "@/components/ui/Section";
import { dayToIso, fmtDay, nf } from "@/lib/format";
import { useLinks } from "@/lib/period";
import { BADGES, badgeScore, computeBadges, TIER_NAMES, type BadgeCategory, type BadgeResult } from "@/lib/stats/badges";
import { useData } from "@/lib/store/DataProvider";

const TIER_FILL = ["fill-bronze", "fill-silver", "fill-gold"] as const;
const TIER_TEXT = ["text-bronze", "text-silver", "text-gold"] as const;
const CATEGORIES: BadgeCategory[] = ["Fidélité", "Régularité", "Exploration", "Intensité", "Insolite"];

const goal = (r: BadgeResult, k: number) => r.def.goal.replace("{n}", nf(r.def.tiers[k]));

/** Médaille : anneau et étoile à la couleur du palier atteint (gris si aucun). */
function Medal({ tier }: { tier: number }) {
  const fill = tier >= 0 ? TIER_FILL[tier] : "fill-line";
  return (
    <svg viewBox="0 0 48 48" width="48" height="48" className="shrink-0" aria-hidden>
      <circle cx="24" cy="24" r="22" className={fill} />
      <circle cx="24" cy="24" r="17" className="fill-card" />
      <path
        d="M24 12.5l3.4 6.9 7.6 1.1-5.5 5.4 1.3 7.6-6.8-3.6-6.8 3.6 1.3-7.6-5.5-5.4 7.6-1.1z"
        className={fill}
      />
    </svg>
  );
}

function BadgeCard({ r }: { r: BadgeResult }) {
  const links = useLinks();
  const next = r.tier + 1;
  const done = r.tier === 2;
  const target = r.def.tiers[Math.min(next, 2)];
  const ratio = done ? 1 : Math.min(1, r.value / target);

  return (
    <article
      className={`flex flex-col gap-3 rounded-panel bg-card p-4 ${r.available ? "" : "opacity-50"}`}
      aria-label={`${r.def.name} : ${r.tier >= 0 ? TIER_NAMES[r.tier] : "pas encore débloqué"}`}
    >
      <div className="flex items-center gap-3">
        <Medal tier={r.tier} />
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-bold">{r.def.name}</h3>
          <p className={`text-[13px] font-semibold ${r.tier >= 0 ? TIER_TEXT[r.tier] : "text-muted"}`}>
            {r.tier >= 0 ? TIER_NAMES[r.tier] : "À débloquer"}
          </p>
        </div>
      </div>

      {!r.available ? (
        <p className="text-[13px] text-muted">Nécessite l’Extended streaming history.</p>
      ) : (
        <>
          <p className="text-[13px] text-muted">
            {done ? goal(r, 2) : `Prochain palier : ${goal(r, next).charAt(0).toLowerCase()}${goal(r, next).slice(1)}`}
          </p>
          <div>
            <svg viewBox="0 0 100 6" preserveAspectRatio="none" width="100%" height="6" aria-hidden>
              <rect x="0" y="0" width="100" height="6" rx="3" className="fill-elev" />
              <rect
                x="0"
                y="0"
                width={ratio * 100}
                height="6"
                rx="3"
                className={done ? "fill-gold" : "fill-accent"}
              />
            </svg>
            <p className="mt-1 text-right text-xs text-muted tabular-nums">
              {nf(Math.floor(r.value))}
              {!done && ` / ${nf(target)}`}
            </p>
          </div>
          {r.tier >= 0 && (
            <ul className="flex flex-col gap-0.5 border-t border-line pt-2 text-xs">
              {r.unlockedDays.map((d, k) =>
                d === null ? null : (
                  <li key={k} className="flex justify-between gap-2">
                    <span className={TIER_TEXT[k]}>{TIER_NAMES[k]}</span>
                    <AppLink href={links.day(dayToIso(d))} className="text-muted hover:text-text hover:underline">
                      {fmtDay(d)}
                    </AppLink>
                  </li>
                ),
              )}
            </ul>
          )}
        </>
      )}
    </article>
  );
}

export function BadgesView() {
  const { index: ix } = useData();
  if (!ix) return null;
  if (!ix.n) return <Empty />;
  const results = computeBadges(ix, BADGES);
  const score = badgeScore(results);
  const latest = results
    .flatMap((r) => r.unlockedDays.map((d, k) => ({ r, k, d })).filter((x) => x.d !== null))
    .sort((a, b) => b.d! - a.d!)
    .slice(0, 3);

  return (
    <>
      <div className="mt-2.5 mb-3.5 flex flex-wrap items-baseline gap-x-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Tes badges</h1>
        <span className="text-[13px] text-muted">
          {score.unlocked} paliers débloqués sur {score.total} · calculés sur tout ton historique
        </span>
      </div>

      {latest.length > 0 && (
        <p className="mb-2 text-[13px] text-muted">
          Derniers obtenus :{" "}
          {latest.map(({ r, k, d }, i) => (
            <span key={`${r.def.id}${k}`}>
              {i > 0 && " · "}
              <b className={TIER_TEXT[k]}>
                {r.def.name} {TIER_NAMES[k].toLowerCase()}
              </b>{" "}
              le {fmtDay(d!)}
            </span>
          ))}
        </p>
      )}

      {CATEGORIES.map((cat) => (
        <section key={cat} className="mt-7">
          <h2 className="mb-3 text-xl font-extrabold tracking-tight">{cat}</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3">
            {results
              .filter((r) => r.def.category === cat)
              .map((r) => (
                <BadgeCard key={r.def.id} r={r} />
              ))}
          </div>
        </section>
      ))}
    </>
  );
}
