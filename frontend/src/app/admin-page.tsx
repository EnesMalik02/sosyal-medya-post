import { Inbox, MessageSquareText, Store } from "lucide-react";
import { site } from "@/app/site";
import { AdminGate, AdminPanel, type AdminSection } from "@/features/admin";
import {
  BusinessSettingsForm,
  businessName,
  useBusinessSettings,
} from "@/features/business-settings";
import { ContactInbox, useUnreadContactCount } from "@/features/contact";
import { AdminPosts } from "@/features/posts";
import type { Localized } from "@/lib/i18n";

const sectionLabels: Localized<{ posts: string; inbox: string; business: string }> = {
  tr: { posts: "Paylaşımlar", inbox: "Gelen mesajlar", business: "İşletme bilgileri" },
  en: { posts: "Posts", inbox: "Messages", business: "Business details" },
};

function AdminSections() {
  const labels = sectionLabels[site.locale];
  const settings = useBusinessSettings();
  const unread = useUnreadContactCount();
  const title = settings.data ? businessName(settings.data) : site.name;
  const sections: AdminSection[] = [
    { id: "posts", label: labels.posts, icon: MessageSquareText, render: () => <AdminPosts /> },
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
