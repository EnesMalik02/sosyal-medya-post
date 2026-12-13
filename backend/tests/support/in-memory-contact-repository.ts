import { randomUUID } from "node:crypto";
import type { ContactMessage, ContactStatus } from "@app/contracts";
import type {
  ContactRepository,
  NewContactMessage,
} from "../../src/features/contact/contact.repository.ts";

export class InMemoryContactRepository implements ContactRepository {
  readonly messages: ContactMessage[] = [];

  list(limit: number): Promise<ContactMessage[]> {
    const newest = [...this.messages].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return Promise.resolve(newest.slice(0, limit));
  }

  find(id: string): Promise<ContactMessage | undefined> {
    return Promise.resolve(this.messages.find((message) => message.id === id));
  }

  create(input: NewContactMessage): Promise<ContactMessage> {
    const { receivedAt, ...fields } = input;
    const message: ContactMessage = {
      ...fields,
      id: randomUUID(),
      status: "new",
      createdAt: (receivedAt ?? new Date()).toISOString(),
    };
    this.messages.push(message);
    return Promise.resolve(message);
  }

  updateStatus(
    id: string,
    from: ContactStatus,
    to: ContactStatus,
  ): Promise<ContactMessage | undefined> {
    const message = this.messages.find((item) => item.id === id && item.status === from);
    if (message) message.status = to;
    return Promise.resolve(message && { ...message });
  }
}
