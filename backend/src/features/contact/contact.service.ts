import {
  CONTACT_INBOX_LIMIT,
  contactWorkflow,
  type ContactMessage,
  type ContactMessageSubmission,
  type ContactStatus,
} from "@app/contracts";
import { changeStatus } from "../../lib/status.ts";
import type { ContactRepository } from "./contact.repository.ts";

export class ContactService {
  readonly #repository: ContactRepository;

  constructor(repository: ContactRepository) {
    this.#repository = repository;
  }

  async submit(input: ContactMessageSubmission): Promise<void> {
    if (input.website !== "") return;
    await this.#repository.create({
      name: input.name,
      email: input.email,
      phone: input.phone,
      message: input.message,
    });
  }

  list(): Promise<ContactMessage[]> {
    return this.#repository.list(CONTACT_INBOX_LIMIT);
  }

  changeStatus(id: string, to: ContactStatus): Promise<ContactMessage> {
    return changeStatus(contactWorkflow, this.#repository, {
      id,
      to,
      notFound: "Message not found.",
    });
  }
}
