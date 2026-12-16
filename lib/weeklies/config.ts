/**
 * Nome exibido do subsistema de checklist. Configurável por WEEKLIES_APP_NAME;
 * padrão: "MIR4 Schedule". A rota pública fica em /weeklies.
 */
export function weekliesAppName(): string {
  const raw = (process.env.WEEKLIES_APP_NAME || "").trim();
  return raw || "MIR4 Schedule";
}
