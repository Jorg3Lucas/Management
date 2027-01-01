import { getSessionUser } from "@/lib/auth";
import { isSalaryBridgeAuthorized, salaryEvents, salaryRealtimeSnapshot } from "@/lib/salary-realtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function authorized(request: Request): Promise<boolean> {
  if (isSalaryBridgeAuthorized(request)) return true;
  const user = await getSessionUser();
  return Boolean(user);
}

/**
 * Fluxo em tempo real (Server-Sent Events) do salário.
 * O painel abre com a sessão do usuário; o bot pode abrir com ?token=$SALARY_TOKEN.
 * Eventos: `vote`, `poll`, `votes-reset`, `member-update`.
 */
export async function GET(request: Request): Promise<Response> {
  if (!(await authorized(request))) {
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

      send("snapshot", salaryRealtimeSnapshot());
      const listener = (event: unknown) => send("salary", event);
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
