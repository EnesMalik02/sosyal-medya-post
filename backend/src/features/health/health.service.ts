import type { Health } from "@app/contracts";

export const READY_MESSAGE = "Your workspace is ready";

export interface HealthProbe {
  ping(): Promise<void>;
}

export class HealthService {
  readonly #probe: HealthProbe;

  constructor(probe: HealthProbe) {
    this.#probe = probe;
  }

  async check(): Promise<Health> {
    await this.#probe.ping();
    return { status: "ready", message: READY_MESSAGE };
  }
}
