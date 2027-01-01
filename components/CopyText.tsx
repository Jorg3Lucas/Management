"use client";

import { useEffect, useRef, useState } from "react";

/** Usado quando o navegador não libera a Clipboard API (http, permissão negada). */
function legacyCopy(text: string) {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  document.execCommand("copy");
  document.body.removeChild(area);
}

/**
 * Botão que copia um texto (token, URL) ao clique e mostra "Copiado!".
 * O texto fica visível ao lado para o usuário conferir/colar à mão.
 */
export function CopyText({
  value,
  label,
  copiedLabel,
  className = "btn sm ghost",
}: {
  value: string;
  label: string;
  copiedLabel: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      legacyCopy(value);
    }
    setCopied(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <span className="row" style={{ gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <code style={{ wordBreak: "break-all" }}>{value}</code>
      <button type="button" className={className} onClick={copy} aria-label={label}>
        {copied ? copiedLabel : label}
      </button>
    </span>
  );
}
