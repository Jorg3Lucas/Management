// ==========================================
// 💰 SALARY BRIDGE — cópia de referência do arquivo que vive no bot em src/handlers/salary-bridge.js
// Manda os eventos de `salaryEvents` (vote, poll, votes-reset) para o site e
// escuta o SSE do painel para receber as mudanças feitas lá.
// ==========================================

/** URL base do painel e token compartilhado (SITE_URL / SALARY_BRIDGE_TOKEN). */
export function salaryBridgeConfig(env = process.env) {
    return {
        siteUrl: String(env.SITE_URL || '').trim().replace(/\/+$/, ''),
        token: String(env.SALARY_BRIDGE_TOKEN || env.SALARY_TOKEN || '').trim()
    };
}

/** POST JSON autenticado no painel; nunca lança erro (só avisa no log). */
export async function postSalaryBridge({ siteUrl, token }, path, body) {
    if (!siteUrl || !token) return false;
    try {
        const response = await fetch(`${siteUrl}${path}`, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                authorization: `Bearer ${token}`
            },
            body: JSON.stringify(body)
        });
        if (!response.ok) {
            const text = await response.text().catch(() => '');
            console.warn(`[salary-bridge] ${path} ${response.status}: ${text}`);
            return false;
        }
        return true;
    } catch (error) {
        console.warn(`[salary-bridge] falha ao enviar ${path}:`, error.message);
        return false;
    }
}

/**
 * Envia cada evento de `salaryEvents` para o painel:
 *   'vote'        -> POST /api/salary/votes
 *   'poll'        -> POST /api/salary/poll { status, week, pollClosesAt }
 *   'votes-reset' -> POST /api/salary/poll { event: 'votes-reset', week, count }
 *
 * @param {import('node:events').EventEmitter} salaryEvents
 * @param {{ siteUrl: string, token: string }} options
 */
export function attachSalaryBridge(salaryEvents, options) {
    const { siteUrl, token } = options || {};
    if (!siteUrl || !token) {
        console.warn('[salary-bridge] SITE_URL/SALARY_BRIDGE_TOKEN ausentes: ponte em tempo real desligada.');
        return;
    }

    salaryEvents.on('vote', ({ userId, vote, week }) => {
        void postSalaryBridge({ siteUrl, token }, '/api/salary/votes', {
            userId,
            userName: vote?.userName,
            discordName: vote?.discordName,
            rankedName: vote?.rankedName,
            yellowPercent: vote?.yellowPercent,
            purplePercent: vote?.purplePercent,
            week
        });
    });

    salaryEvents.on('poll', ({ status, week, pollClosesAt }) => {
        void postSalaryBridge({ siteUrl, token }, '/api/salary/poll', { status, week, pollClosesAt });
    });

    salaryEvents.on('votes-reset', ({ week, count }) => {
        void postSalaryBridge({ siteUrl, token }, '/api/salary/poll', { event: 'votes-reset', week, count });
    });

    console.log(`[salary-bridge] eventos do salário serão enviados para ${siteUrl}.`);
}

/**
 * Empurra o estado atual da enquete e todos os votos para o painel (usado no
 * boot para o site alcançar o bot quando perdeu algum evento).
 * @param {{ status?: string, week?: { key: string } | string, pollClosesAt?: string|null, votes?: object[] }} snapshot
 * @param {{ siteUrl: string, token: string }} options
 */
export async function pushSalarySnapshot(snapshot, options) {
    const { siteUrl, token } = options || {};
    if (!siteUrl || !token || !snapshot) return;
    const week = typeof snapshot.week === 'string' ? snapshot.week : snapshot.week?.key;
    const result = await postSalaryBridge({ siteUrl, token }, '/api/salary/poll', {
        status: snapshot.status,
        week,
        pollClosesAt: snapshot.pollClosesAt ?? null
    });
    if (!result) return;
    for (const vote of snapshot.votes || []) {
        await postSalaryBridge({ siteUrl, token }, '/api/salary/votes', {
            userId: vote.userId,
            userName: vote.userName,
            discordName: vote.discordName,
            rankedName: vote.rankedName,
            yellowPercent: vote.yellowPercent,
            purplePercent: vote.purplePercent,
            week
        });
    }
    console.log(`[salary-bridge] snapshot enviado ao painel (${(snapshot.votes || []).length} voto(s), semana ${week}).`);
}

/**
 * Escuta as mudanças do painel via SSE (/api/salary/events?token=...).
 * Reconecta sozinho a cada 5s quando a conexão cai.
 * @param {{ siteUrl: string, token: string }} options
 * @param {(event: object) => void} onEvent
 * @returns {() => void} função para encerrar a escuta
 */
export function watchSiteSalaryEvents(options, onEvent) {
    const { siteUrl, token } = options || {};
    if (!siteUrl || !token) return () => {};

    const controller = new AbortController();
    const run = async () => {
        while (!controller.signal.aborted) {
            try {
                const response = await fetch(`${siteUrl}/api/salary/events?token=${encodeURIComponent(token)}`, {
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
