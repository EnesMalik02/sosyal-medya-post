import { apiRequest, jsonBody } from "@/lib/api-client";
import {
  contactMessageListSchema,
  contactMessageSchema,
  contactReceiptSchema,
  contactStatusChangeSchema,
  createContactMessageSchema,
  type ContactMessage,
  type ContactStatus,
  type CreateContactMessageInput,
} from "@/lib/contracts";

export type { ContactMessage, ContactStatus } from "@/lib/contracts";

export function sendContactMessage(input: CreateContactMessageInput): Promise<{ received: true }> {
  return apiRequest(
    "/contact",
    contactReceiptSchema,
    jsonBody("POST", createContactMessageSchema.parse(input)),
  );
}

export function listContactMessages(): Promise<ContactMessage[]> {
  return apiRequest("/admin/contact-messages", contactMessageListSchema);
}

export function changeContactStatus(change: {
  id: string;
  status: ContactStatus;
}): Promise<ContactMessage> {
  return apiRequest(
    `/admin/contact-messages/${encodeURIComponent(change.id)}`,
    contactMessageSchema,
    jsonBody("PATCH", contactStatusChangeSchema.parse({ status: change.status })),
  );
}
