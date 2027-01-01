// ==========================================
// 💰 SALARY BRIDGE — liga o bot do Discord ao painel em tempo real
// Copie este arquivo para o repositório do bot (ex.: src/handlers/salary-bridge.mjs)
// e chame attachSalaryBridge(salaryEvents, { siteUrl, token }) no boot.
// ==========================================

/**
 * Envia cada evento de `salaryEvents` (vote, poll, votes-reset) para o painel.
 *   'vote'        -> POST /api/salary/votes
 *   'poll'        -> POST /api/salary/poll { status, week, pollClosesAt }
 *   'votes-reset' -> POST /api/salary/poll { event: 'votes-reset', week, count }
 *
 * @param {import('node:events').EventEmitter} salaryEvents
 * @param {{ siteUrl: string, token: string }} options
 */
export function attachSalaryBridge(salaryEvents, { siteUrl, token }) {
    const base = String(siteUrl || '').replace(/\/+$/, '');
    if (!base || !token) {
        console.warn('[salary-bridge] siteUrl/token ausentes: ponte em tempo real desligada.');
        return;
    }

    const post = (path, body) =>
        fetch(`${base}${path}`, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                authorization: `Bearer ${token}`
            },
            body: JSON.stringify(body)
        })
            .then(async (response) => {
                if (!response.ok) {
                    const text = await response.text().catch(() => '');
                    console.warn(`[salary-bridge] ${path} ${response.status}: ${text}`);
                }
            })
            .catch((error) => console.warn(`[salary-bridge] falha ao enviar ${path}:`, error.message));

    salaryEvents.on('vote', ({ userId, vote, week }) => {
        void post('/api/salary/votes', {
            userId,
            userName: vote?.userName,
            rankedName: vote?.rankedName,
            yellowPercent: vote?.yellowPercent,
            purplePercent: vote?.purplePercent,
            week
        });
    });

    salaryEvents.on('poll', ({ status, week, pollClosesAt }) => {
        void post('/api/salary/poll', { status, week, pollClosesAt });
    });

    salaryEvents.on('votes-reset', ({ week, count }) => {
        void post('/api/salary/poll', { event: 'votes-reset', week, count });
    });

    console.log(`[salary-bridge] eventos do salário serão enviados para ${base}.`);
}

/**
 * Opcional: o bot escuta as mudanças feitas no painel (SSE) em tempo real.
 * @param {{ siteUrl: string, token: string }} options
 * @param {(event: object) => void} onEvent
 * @returns {() => void} função para encerrar a escuta
 */
export function watchSiteSalaryEvents({ siteUrl, token }, onEvent) {
    const base = String(siteUrl || '').replace(/\/+$/, '');
    if (!base || !token) return () => {};

    const controller = new AbortController();
    const run = async () => {
        while (!controller.signal.aborted) {
            try {
                const response = await fetch(`${base}/api/salary/events?token=${encodeURIComponent(token)}`, {
                    signal: controller.signal
                });
                if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);

                const reader = response.body.getReader();
                const decoder = new TextDecoder();
                let buffer = '';
                for (;;) {
                    const { value, done } = await reader.read();
                    if (done) break;
                    buffer += decoder.decode(value, { stream: true });
                    let index;
                    while ((index = buffer.indexOf('\n\n')) >= 0) {
                        const chunk = buffer.slice(0, index);
                        buffer = buffer.slice(index + 2);
                        const dataLine = chunk.split('\n').find((line) => line.startsWith('data: '));
                        if (!dataLine) continue;
                        try {
                            const event = JSON.parse(dataLine.slice(6));
                            if (event?.type) onEvent(event);
                        } catch {
                            // ignora linha inválida
                        }
                    }
                }
            } catch (error) {
                if (controller.signal.aborted) return;
                console.warn('[salary-bridge] SSE caiu, reconectando:', error.message);
                await new Promise((resolve) => setTimeout(resolve, 5000));
            }
        }
    };
    void run();
    return () => controller.abort();
}
