"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export type SalaryLiveLabels = {
  live: string;
  offline: string;
  pollOpen: string;
  pollClosed: string;
  vote: string;
  votesReset: string;
  week: string;
};

type SalaryEvent = {
  type: string;
  userName?: string;
  rankedName?: string | null;
  matched?: number;
  status?: string;
  week?: string;
  count?: number;
};

/**
 * Escuta o fluxo SSE do salário e atualiza a página sozinha quando o bot
 * (ou outra aba) muda um voto ou o estado da enquete.
 */
export function SalaryLive({ labels, serverCode }: { labels: SalaryLiveLabels; serverCode?: string }) {
  const router = useRouter();
  const [connected, setConnected] = useState(false);
  const [status, setStatus] = useState<"open" | "closed" | null>(null);
  const [lastEvent, setLastEvent] = useState<string>("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const url = serverCode ? `/api/salary/events?server=${encodeURIComponent(serverCode)}` : "/api/salary/events";
    const source = new EventSource(url);

    const refresh = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 400);
    };

    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);

    source.addEventListener("snapshot", (message) => {
      setConnected(true);
      try {
        const data = JSON.parse((message as MessageEvent).data) as { status?: string };
        if (data.status === "open" || data.status === "closed") setStatus(data.status);
      } catch {
        // ignora
      }
    });

    source.addEventListener("salary", (message) => {
      let event: SalaryEvent;
      try {
        event = JSON.parse((message as MessageEvent).data) as SalaryEvent;
      } catch {
        return;
      }

      if (event.type === "poll") {
        if (event.status === "open" || event.status === "closed") setStatus(event.status);
        setLastEvent(event.status === "open" ? labels.pollOpen : labels.pollClosed);
      } else if (event.type === "vote") {
        const name = event.rankedName || event.userName || "?";
        setLastEvent(labels.vote.replace("{name}", name));
      } else if (event.type === "votes-reset") {
        setLastEvent(labels.votesReset);
      }

      if (event.week) setLastEvent((text) => (text.includes(event.week ?? "~") ? text : `${text} · ${labels.week.replace("{week}", event.week ?? "")}`));
      refresh();
    });

    return () => {
      source.close();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [labels.pollClosed, labels.pollOpen, labels.vote, labels.votesReset, labels.week, router, serverCode]);

  return (
    <div className="salary-live" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <span className={`badge${connected ? " ok" : ""}`}>{connected ? labels.live : labels.offline}</span>
      {status ? <span className={`badge${status === "open" ? " gold" : ""}`}>{status === "open" ? labels.pollOpen : labels.pollClosed}</span> : null}
      {lastEvent ? <span className="small muted">{lastEvent}</span> : null}
    </div>
  );
}
