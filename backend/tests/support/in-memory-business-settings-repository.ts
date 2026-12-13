import type { BusinessProfile, BusinessSettings } from "@app/contracts";
import type { BusinessSettingsRepository } from "../../src/features/business-settings/business-settings.repository.ts";

export class InMemoryBusinessSettingsRepository implements BusinessSettingsRepository {
  settings: BusinessSettings | undefined;

  get(): Promise<BusinessSettings | undefined> {
    return Promise.resolve(this.settings);
  }

  save(profile: BusinessProfile): Promise<BusinessSettings> {
    this.settings = { ...profile, updatedAt: new Date().toISOString() };
    return Promise.resolve(this.settings);
  }
}
