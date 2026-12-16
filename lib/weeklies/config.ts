/**
 * Checklist subsystem display name. Configurable via WEEKLIES_APP_NAME;
 * default: "MIR4 Schedule". The public route is /weeklies.
 */
export function weekliesAppName(): string {
  const raw = (process.env.WEEKLIES_APP_NAME || "").trim();
  return raw || "MIR4 Schedule";
}
