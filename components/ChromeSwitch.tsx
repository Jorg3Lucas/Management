"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * O Weeklies é um subsistema com layout próprio: fora de /weeklies o painel usa o
 * Shell normal; dentro de /weeklies o conteúdo renderiza sozinho.
 */
export function ChromeSwitch({ panel, children }: { panel: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/weeklies" || pathname.startsWith("/weeklies/")) return <>{children}</>;
  return <>{panel}</>;
}
