/**
 * Nome exibido do subsistema de checklist. Configurável por ARKE_APP_NAME;
 * "Arke" era só um exemplo. Também define a chave do cookie e das rotas
 * (rota pública /weeklies).
 */
export function arkeAppName(): string {
  const raw = (process.env.ARKE_APP_NAME || "").trim();
  return raw || "MIR4 Schedule";
}
