"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * Preserva a rolagem da página por aba. Ao trocar de aba, guarda a posição
 * atual e, se a aba de destino já foi visitada, volta para onde ela estava.
 */
export function useTabScroll(activeKey: string) {
  const positions = useRef<Map<string, number>>(new Map());
  const activeRef = useRef(activeKey);

  useEffect(() => {
    const onScroll = () => {
      positions.current.set(activeRef.current, window.scrollY);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useLayoutEffect(() => {
    const previous = activeRef.current;
    if (previous === activeKey) return;
    positions.current.set(previous, window.scrollY);
    activeRef.current = activeKey;
    const target = positions.current.get(activeKey);
    if (target === undefined) return;
    window.scrollTo({ top: target, left: 0, behavior: "instant" });
    const frame = requestAnimationFrame(() => {
      window.scrollTo({ top: target, left: 0, behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [activeKey]);
}
