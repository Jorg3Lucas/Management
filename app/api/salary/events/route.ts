import { accessibleServers, getSessionUser } from "@/lib/auth";
import { getServerByCode } from "@/lib/queries";
import {
  resolveSalaryBridgeAuth,
  salaryEvents,
  salaryRealtimeSnapshot,
  type SalaryRealtimeEvent,
  type SalaryScope,
} from "@/lib/salary-realtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Token do bot (escopo do servidor do bot) ou sessão do painel (`?server=EU11`). */
async function streamScope(request: Request): Promise<SalaryScope | null> {
  const bridge = resolveSalaryBridgeAuth(request);
  if (bridge) return bridge;
  const user = await getSessionUser();
  if (!user) return null;
  const url = new URL(request.url);
  const code = url.searchParams.get("server") ?? "";
  const servers = accessibleServers(user);
  const server = code ? servers.find((entry) => entry.code.toUpperCase() === code.toUpperCase()) : servers[0];
  if (server) return { serverId: server.id, serverCode: server.code };
  // Sem servidor escolhido: cai no escopo do código, se existir.
  const fallback = getServerByCode(code);
  return fallback ? { serverId: fallback.id, serverCode: fallback.code } : null;
}

/**
 * Fluxo em tempo real (Server-Sent Events) do salário de um servidor.
 * O painel abre com a sessão do usuário e `?server=EU11`; o bot abre com
 * `?token=$SALARY_BRIDGE_TOKEN`. Eventos: `vote`, `poll`, `votes-reset`, `member-update`.
 */
export async function GET(request: Request): Promise<Response> {
  const scope = await streamScope(request);
  if (!scope) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }

  const encoder = new TextEncoder();
  const emitter = salaryEvents();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const send = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          cleanup();
        }
      };

      send("snapshot", salaryRealtimeSnapshot(scope));
      const listener = (event: SalaryRealtimeEvent) => {
        if (event.serverId !== scope.serverId) return;
        send("salary", event);
      };
      emitter.on("event", listener);

      const ping = setInterval(() => send("ping", { at: Date.now() }), 25_000);
      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(ping);
        emitter.off("event", listener);
        try {
          controller.close();
        } catch {
          // já fechado
        }
      };
      request.signal.addEventListener("abort", cleanup);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}
