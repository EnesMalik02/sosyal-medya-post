import type { ContactMessage } from "@app/contracts";
import type {
  ContactRepository,
  NewContactMessage,
} from "../features/contact/contact.repository.ts";
import type { Logger } from "../lib/logger.ts";

export interface SampleDataTargets {
  contact: ContactRepository;
}

const HOUR_MS = 60 * 60 * 1000;

function sampleMessages(now: number): NewContactMessage[] {
  return [
    {
      name: "Ayşe Yılmaz",
      email: "ayse.yilmaz@example.com",
      phone: "",
      message:
        "Merhaba, hafta sonu da açık mısınız? Cumartesi öğleden sonra uğramayı düşünüyorum.",
      receivedAt: new Date(now - 3 * HOUR_MS),
    },
    {
      name: "Can Öztürk",
      email: "",
      phone: "0500 000 00 00",
      message:
        "Fiyatlarınız hakkında bilgi alabilir miyim? Uygun olduğunuzda telefonla dönerseniz sevinirim.",
      receivedAt: new Date(now - 26 * HOUR_MS),
    },
    {
      name: "Deniz Şahin",
      email: "deniz.sahin@example.com",
      phone: "",
      message: "Geçen hafta ilginiz için teşekkür ederim, her şey için elinize sağlık.",
      receivedAt: new Date(now - 74 * HOUR_MS),
    },
  ];
}

export async function seedSampleData(
  targets: SampleDataTargets,
  logger: Logger,
  now = Date.now(),
): Promise<boolean> {
  if ((await targets.contact.list(1)).length > 0) return false;
  const created: ContactMessage[] = [];
  for (const message of sampleMessages(now)) created.push(await targets.contact.create(message));
  const oldest = created.at(-1);
  if (oldest) await targets.contact.updateStatus(oldest.id, "new", "read");
  logger.info("Development sample messages added.", { messages: created.length });
  return true;
}
