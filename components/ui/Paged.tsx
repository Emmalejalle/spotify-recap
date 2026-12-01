"use client";

import { useState, type ReactNode } from "react";
import { ShowMore } from "./ShowMore";

/**
 * Pagination incrémentale : affiche `first` éléments puis `step` de plus à chaque clic.
 * Donner une `key` au composant pour remettre à zéro (changement de période, de tri…).
 */
export function Paged({
  total,
  first = 100,
  step = 200,
  children,
}: {
  total: number;
  first?: number;
  step?: number;
  children: (limit: number) => ReactNode;
}) {
  const [limit, setLimit] = useState(first);
  return (
    <>
      {children(limit)}
      <ShowMore shown={Math.min(limit, total)} total={total} onMore={() => setLimit((l) => l + step)} />
    </>
  );
}
