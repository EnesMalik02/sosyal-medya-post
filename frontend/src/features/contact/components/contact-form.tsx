import { CircleCheck } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { site } from "@/app/site";
import { fieldErrors, focusFirstInvalid, type FieldErrors } from "@/components/form/field-errors";
import { FormField, TextField } from "@/components/form/form-field";
import { SubmitButton } from "@/components/form/submit-button";
import { Link } from "@/components/navigation/link";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { legalPath } from "@/features/legal";
import { CONTACT_MESSAGE_MAX_LENGTH, createContactMessageSchema } from "@/lib/contracts";
import { problemMessage } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { contactCopy } from "../copy";
import { useSendContactMessage } from "../hooks";

const EMPTY_FORM = { name: "", email: "", phone: "", message: "", website: "" };

function SentNotice({ onReset }: { onReset: () => void }) {
  const copy = contactCopy[site.locale].form;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <div role="status" className="flex flex-col items-start gap-4 rounded-xl border bg-card p-6">
      <CircleCheck className="size-6 text-success" aria-hidden />
      <div className="space-y-1">
        <h3 ref={heading} tabIndex={-1} className="font-semibold outline-none">
          {copy.sentTitle}
        </h3>
        <p className="text-sm text-muted-foreground">{copy.sentBody}</p>
      </div>
      <Button variant="outline" onClick={onReset}>
        {copy.sendAnother}
      </Button>
    </div>
  );
}

export function ContactForm({ className }: { className?: string }) {
  const copy = contactCopy[site.locale].form;
  const send = useSendContactMessage();
  const [values, setValues] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const update = (field: keyof typeof EMPTY_FORM) => (value: string) =>
    setValues((current) => ({ ...current, [field]: value }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (send.isPending) return;
    const parsed = createContactMessageSchema.safeParse(values);
    if (!parsed.success) {
      const form = event.currentTarget;
      flushSync(() => setErrors(fieldErrors(parsed.error, copy.errors, copy.errors.message)));
      focusFirstInvalid(form);
      return;
    }
    setErrors({});
    send.mutate(parsed.data, { onSuccess: () => setValues(EMPTY_FORM) });
  }

  if (send.isSuccess) return <SentNotice onReset={() => send.reset()} />;

  return (
    <form onSubmit={submit} noValidate className={cn("space-y-4", className)}>
      <TextField
        id="contact-name"
        label={copy.name}
        autoComplete="name"
        required
        value={values.name}
        onValueChange={update("name")}
        error={errors.name}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="contact-email"
          label={copy.email}
          type="email"
          autoComplete="email"
          value={values.email}
          onValueChange={update("email")}
          error={errors.email}
          hint={copy.reachHint}
        />
        <TextField
          id="contact-phone"
          label={copy.phone}
          type="tel"
          autoComplete="tel"
          value={values.phone}
          onValueChange={update("phone")}
          error={errors.phone}
        />
      </div>
      <FormField id="contact-message" label={copy.message} error={errors.message} required>
        {(control) => (
          <Textarea
            {...control}
            rows={5}
            maxLength={CONTACT_MESSAGE_MAX_LENGTH}
            value={values.message}
            onChange={(event) => update("message")(event.target.value)}
          />
        )}
      </FormField>
      <div aria-hidden="true" className="sr-only">
        <label htmlFor="contact-website">Website</label>
        <input
          id="contact-website"
          tabIndex={-1}
          autoComplete="off"
          value={values.website}
          onChange={(event) => update("website")(event.target.value)}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {copy.privacyBefore}
        <Link to={legalPath("privacy")} className="underline underline-offset-4">
          {copy.privacyLink}
        </Link>
        {copy.privacyAfter}
      </p>
      {send.isError && (
        <p role="alert" className="text-sm text-destructive">
          {problemMessage(send.error, site.locale)}
        </p>
      )}
      <SubmitButton pending={send.isPending} label={copy.submit} pendingLabel={copy.sending} />
    </form>
  );
}
