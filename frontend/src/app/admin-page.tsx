import { Inbox, Store } from "lucide-react";
import { site } from "@/app/site";
import { AdminGate, AdminPanel, type AdminSection } from "@/features/admin";
import {
  BusinessSettingsForm,
  businessName,
  useBusinessSettings,
} from "@/features/business-settings";
import { ContactInbox, useUnreadContactCount } from "@/features/contact";
import type { Localized } from "@/lib/i18n";

const sectionLabels: Localized<{ inbox: string; business: string }> = {
  tr: { inbox: "Gelen mesajlar", business: "İşletme bilgileri" },
  en: { inbox: "Messages", business: "Business details" },
};

function AdminSections() {
  const labels = sectionLabels[site.locale];
  const settings = useBusinessSettings();
  const unread = useUnreadContactCount();
  const title = settings.data ? businessName(settings.data) : site.name;
  const sections: AdminSection[] = [
    {
      id: "inbox",
      label: labels.inbox,
      icon: Inbox,
      badge: unread,
      render: () => <ContactInbox />,
    },
    { id: "business", label: labels.business, icon: Store, render: () => <BusinessSettingsForm /> },
  ];
  return <AdminPanel title={title} sections={sections} />;
}

export function AdminPage() {
  return (
    <AdminGate>
      <AdminSections />
    </AdminGate>
  );
}
