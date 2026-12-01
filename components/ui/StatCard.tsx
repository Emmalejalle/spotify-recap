import { AppLink } from "@/components/ui/AppLink";
import type { ReactNode } from "react";

interface Props {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  href?: string;
}

export function StatCard({ label, value, sub, href }: Props) {
  const body = (
    <>
      <p className="text-xs font-bold uppercase tracking-wider text-muted">{label}</p>
      <p
        className={`mt-1 leading-tight font-extrabold tracking-tight ${
          typeof value === "string" && value.length > 10 ? "text-[22px]" : "text-[28px]"
        }`}
      >
        {value}
      </p>
      {sub && <p className="line-clamp-2 text-[12.5px] text-muted">{sub}</p>}
    </>
  );
  const cls = "block min-w-0 rounded-panel bg-card px-[18px] py-4";
  return href ? (
    <AppLink href={href} className={`${cls} transition-colors hover:bg-hover`}>
      {body}
    </AppLink>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 md:grid-cols-[repeat(auto-fill,minmax(170px,1fr))]">{children}</div>;
}
