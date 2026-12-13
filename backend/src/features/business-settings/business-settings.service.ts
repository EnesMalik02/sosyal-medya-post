import {
  EMPTY_BUSINESS_PROFILE,
  type BusinessProfile,
  type BusinessSettings,
} from "@app/contracts";
import type { BusinessSettingsRepository } from "./business-settings.repository.ts";

export class BusinessSettingsService {
  readonly #repository: BusinessSettingsRepository;

  constructor(repository: BusinessSettingsRepository) {
    this.#repository = repository;
  }

  async get(): Promise<BusinessSettings> {
    return (await this.#repository.get()) ?? { ...EMPTY_BUSINESS_PROFILE, updatedAt: null };
  }

  update(profile: BusinessProfile): Promise<BusinessSettings> {
    return this.#repository.save(profile);
  }
}
