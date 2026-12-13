import { Mail, Phone } from "lucide-react";
import { site } from "@/app/site";
import { StatusList } from "@/features/admin";
import { contactWorkflow } from "@/lib/contracts";
import { formatDateTime } from "@/lib/format";
import type { ContactMessage } from "../api";
import { contactCopy } from "../copy";
import { useChangeContactStatus, useContactMessages } from "../hooks";

const CONTACT_LINK =
  "inline-flex min-h-10 items-center gap-1.5 text-primary underline-offset-4 hover:underline pointer-coarse:min-h-11";

function MessageSummary({ message }: { message: ContactMessage }) {
  const copy = contactCopy[site.locale].inbox;
  return (
    <article className="space-y-2">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="font-semibold">{message.name}</h3>
        <time dateTime={message.createdAt} className="text-xs font-normal text-muted-foreground">
          {formatDateTime(message.createdAt)}
        </time>
      </header>
      <p className="text-sm font-normal break-words whitespace-pre-line">{message.message}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-normal">
        {message.email && (
          <a
            href={`mailto:${message.email}`}
            aria-label={`${copy.reply}: ${message.email}`}
            className={CONTACT_LINK}
          >
            <Mail className="size-4" aria-hidden />
            {message.email}
          </a>
        )}
        {message.phone && (
          <a href={`tel:${message.phone.replace(/[^\d+]/g, "")}`} className={CONTACT_LINK}>
            <Phone className="size-4" aria-hidden />
            {message.phone}
          </a>
        )}
      </div>
    </article>
  );
}

export function ContactInbox() {
  const copy = contactCopy[site.locale].inbox;
  const messages = useContactMessages();
  const changeStatus = useChangeContactStatus();
  return (
    <StatusList
      label={copy.label}
      query={messages}
      workflow={contactWorkflow}
      statusLabels={copy.statuses}
      actionLabels={copy.actions}
      empty={copy.empty}
      getId={(message) => message.id}
      getStatus={(message) => message.status}
      renderItem={(message) => <MessageSummary message={message} />}
      onStatusChange={(message, status) => changeStatus.mutate({ id: message.id, status })}
      pendingId={changeStatus.isPending ? changeStatus.variables.id : undefined}
      changeError={changeStatus.error}
    />
  );
}
