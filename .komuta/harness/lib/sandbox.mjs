import { existsSync } from "node:fs";

export const SANDBOX_MARKERS = ["/opt/komuta/templates"];

export function insideSandbox(markers = SANDBOX_MARKERS) {
  return Boolean(process.env.KOMUTA_SANDBOX) || markers.some((p) => existsSync(p));
}
