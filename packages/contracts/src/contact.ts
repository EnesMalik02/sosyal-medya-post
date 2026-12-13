import { z } from "zod";
import { optionalEmail, optionalPhone } from "./fields.ts";
import { defineStatusWorkflow } from "./status-workflow.ts";

export const CONTACT_NAME_MAX_LENGTH = 120;
export const CONTACT_MESSAGE_MIN_LENGTH = 10;
export const CONTACT_MESSAGE_MAX_LENGTH = 2000;
export const CONTACT_INBOX_LIMIT = 200;

export const contactWorkflow = defineStatusWorkflow(["new", "read"], {
  new: ["read"],
  read: ["new"],
});

const nameError = { error: `Enter a name between 2 and ${CONTACT_NAME_MAX_LENGTH} characters.` };
const messageError = {
  error: `Write a message between ${CONTACT_MESSAGE_MIN_LENGTH} and ${CONTACT_MESSAGE_MAX_LENGTH} characters.`,
};

export const contactStatusSchema = z.enum(contactWorkflow.statuses);

export const contactMessageIdSchema = z.uuid({ error: "Invalid message identifier." });

export const createContactMessageSchema = z
  .object({
    name: z.string(nameError).trim().min(2, nameError).max(CONTACT_NAME_MAX_LENGTH, nameError),
    email: optionalEmail,
    phone: optionalPhone,
    message: z
      .string(messageError)
      .trim()
      .min(CONTACT_MESSAGE_MIN_LENGTH, messageError)
      .max(CONTACT_MESSAGE_MAX_LENGTH, messageError),
    website: z.string().max(200).default(""),
  })
  .refine((input) => input.email !== "" || input.phone !== "", {
    error: "Leave an e-mail address or a phone number so the business can reply.",
    path: ["email"],
  });

export const contactReceiptSchema = z.object({ received: z.literal(true) });

export const contactMessageSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  phone: z.string(),
  message: z.string(),
  status: contactStatusSchema,
  createdAt: z.iso.datetime({ offset: true }),
});

export const contactMessageListSchema = z.array(contactMessageSchema);

export const contactStatusChangeSchema = z.object({ status: contactStatusSchema });

export type ContactStatus = z.infer<typeof contactStatusSchema>;
export type CreateContactMessageInput = z.input<typeof createContactMessageSchema>;
export type ContactMessageSubmission = z.output<typeof createContactMessageSchema>;
export type ContactMessage = z.infer<typeof contactMessageSchema>;
export type ContactStatusChange = z.infer<typeof contactStatusChangeSchema>;
