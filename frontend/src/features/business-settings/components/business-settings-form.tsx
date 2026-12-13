import { useState, type FormEvent, type ReactNode } from "react";
import { site } from "@/app/site";
import { PanelError, PanelLoading } from "@/features/admin";
import { fieldErrors, type FieldErrors } from "@/components/form/field-errors";
import { FormField, TextField } from "@/components/form/form-field";
import { SubmitButton } from "@/components/form/submit-button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SOCIAL_ACCOUNTS, businessProfileSchema, type SocialAccount } from "@/lib/contracts";
import { problemMessage } from "@/lib/i18n";
import type { BusinessProfile } from "../api";
import { businessCopy, type BusinessCopy } from "../copy";
import { useBusinessSettings, useSaveBusinessSettings } from "../hooks";

type TextKey =
  "name" | "phone" | "email" | "legalName" | "taxOffice" | "taxNumber" | "mersisNumber";
type HourEdge = "opens" | "closes";

interface TextFieldSpec {
  key: TextKey;
  label: (copy: BusinessCopy) => string;
  type?: "tel" | "email";
  autoComplete?: string;
}

const CONTACT_FIELDS: readonly TextFieldSpec[] = [
  { key: "name", label: (copy) => copy.form.name, autoComplete: "organization" },
  { key: "phone", label: (copy) => copy.labels.phone, type: "tel", autoComplete: "tel" },
  { key: "email", label: (copy) => copy.labels.email, type: "email", autoComplete: "email" },
];

const LEGAL_FIELDS: readonly TextFieldSpec[] = [
  { key: "legalName", label: (copy) => copy.form.legalName },
  { key: "taxOffice", label: (copy) => copy.form.taxOffice },
  { key: "taxNumber", label: (copy) => copy.form.taxNumber },
  { key: "mersisNumber", label: (copy) => copy.form.mersisNumber },
];

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      <legend className="px-1 text-base font-semibold">{title}</legend>
      {hint && <p className="-mt-2 text-sm text-muted-foreground">{hint}</p>}
      {children}
    </fieldset>
  );
}

function HoursRow({
  index,
  day,
  values,
  error,
  onChange,
}: {
  index: number;
  day: string;
  values: BusinessProfile["openingHours"][number];
  error?: string;
  onChange: (edge: HourEdge, value: string) => void;
}) {
  const copy = businessCopy[site.locale].form;
  const errorId = error ? `hours-${index}-error` : undefined;
  return (
    <div className="grid grid-cols-3 items-center gap-2 sm:gap-3">
      <span className="text-sm font-medium">{day}</span>
      {(["opens", "closes"] as const).map((edge) => (
        <Input
          key={edge}
          type="time"
          aria-label={edge === "opens" ? copy.opens(day) : copy.closes(day)}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          value={values[edge]}
          onChange={(event) => onChange(edge, event.target.value)}
          className="h-10"
        />
      ))}
      {error && (
        <p id={errorId} className="col-span-3 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function hourError(errors: FieldErrors, index: number): string | undefined {
  return errors[`openingHours.${index}.closes`] ?? errors[`openingHours.${index}.opens`];
}

function SettingsEditor({ initial }: { initial: BusinessProfile }) {
  const copy = businessCopy[site.locale];
  const save = useSaveBusinessSettings();
  const [values, setValues] = useState(() => businessProfileSchema.parse(initial));
  const [errors, setErrors] = useState<FieldErrors>({});

  const edit = (change: (current: BusinessProfile) => BusinessProfile) => {
    if (save.isSuccess || save.isError) save.reset();
    setValues(change);
  };
  const setText = (key: TextKey | "address" | "hoursNote") => (value: string) =>
    edit((current) => ({ ...current, [key]: value }));
  const setSocial = (account: SocialAccount) => (value: string) =>
    edit((current) => ({ ...current, social: { ...current.social, [account]: value } }));
  const setHour = (index: number) => (edge: HourEdge, value: string) =>
    edit((current) => ({
      ...current,
      openingHours: current.openingHours.map((day, position) =>
        position === index ? { ...day, [edge]: value } : day,
      ),
    }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    save.reset();
    const parsed = businessProfileSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error, copy.form.errors, copy.form.tooLong));
      return;
    }
    setErrors({});
    save.mutate(parsed.data, {
      onSuccess: (saved) => setValues(businessProfileSchema.parse(saved)),
    });
  }

  const renderText = (spec: TextFieldSpec) => (
    <TextField
      key={spec.key}
      id={`business-${spec.key}`}
      label={spec.label(copy)}
      type={spec.type}
      autoComplete={spec.autoComplete ?? "off"}
      value={values[spec.key]}
      onValueChange={setText(spec.key)}
      error={errors[spec.key]}
    />
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <p className="text-sm text-muted-foreground">{copy.form.intro}</p>
      <Section title={copy.form.contactSection}>
        <div className="grid gap-4 sm:grid-cols-2">{CONTACT_FIELDS.map(renderText)}</div>
        <FormField id="business-address" label={copy.labels.address} error={errors.address}>
          {(control) => (
            <Textarea
              {...control}
              autoComplete="street-address"
              value={values.address}
              onChange={(event) => setText("address")(event.target.value)}
            />
          )}
        </FormField>
      </Section>
      <Section title={copy.form.hoursSection} hint={copy.form.hoursHint}>
        <div className="space-y-2">
          {copy.days.map((day, index) => (
            <HoursRow
              key={day}
              index={index}
              day={day}
              values={values.openingHours[index] ?? { opens: "", closes: "" }}
              error={hourError(errors, index)}
              onChange={setHour(index)}
            />
          ))}
        </div>
        <TextField
          id="business-hours-note"
          label={copy.form.hoursNote}
          value={values.hoursNote}
          onValueChange={setText("hoursNote")}
          error={errors.hoursNote}
        />
      </Section>
      <Section title={copy.form.socialSection} hint={copy.form.socialHint}>
        <div className="grid gap-4 sm:grid-cols-2">
          {SOCIAL_ACCOUNTS.map((account) => (
            <TextField
              key={account}
              id={`business-social-${account}`}
              label={copy.social[account]}
              type="url"
              inputMode="url"
              placeholder="https://"
              value={values.social[account]}
              onValueChange={setSocial(account)}
              error={errors[`social.${account}`]}
            />
          ))}
        </div>
      </Section>
      <Section title={copy.form.legalSection} hint={copy.form.legalHint}>
        <div className="grid gap-4 sm:grid-cols-2">{LEGAL_FIELDS.map(renderText)}</div>
      </Section>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SubmitButton
          pending={save.isPending}
          label={copy.form.save}
          pendingLabel={copy.form.saving}
        />
        <div aria-live="polite" className="text-sm">
          {Object.keys(errors).length > 0 && (
            <p className="text-destructive">{copy.form.invalid}</p>
          )}
          {save.isError && (
            <p className="text-destructive">{problemMessage(save.error, site.locale)}</p>
          )}
          {save.isSuccess && <p className="text-success">{copy.form.saved}</p>}
        </div>
      </div>
    </form>
  );
}

export function BusinessSettingsForm() {
  const copy = businessCopy[site.locale].form;
  const settings = useBusinessSettings();
  if (settings.isPending) return <PanelLoading label={copy.loading} />;
  if (settings.isError) {
    return <PanelError error={settings.error} onRetry={() => void settings.refetch()} />;
  }
  return <SettingsEditor initial={settings.data} />;
}
