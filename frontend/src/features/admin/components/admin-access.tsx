import { KeyRound, LockKeyhole } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { site } from "@/app/site";
import { fieldErrors, focusFirstInvalid, type FieldErrors } from "@/components/form/field-errors";
import { TextField } from "@/components/form/form-field";
import { SubmitButton } from "@/components/form/submit-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { adminSetupSchema, adminSignInSchema } from "@/lib/contracts";
import { problemMessage, problemStatus } from "@/lib/i18n";
import { adminCopy } from "../copy";
import { useRecheckAdminSession, useSetUpAdmin, useSignInAdmin } from "../hooks";

function AccessCard({
  title,
  body,
  icon,
  children,
}: {
  title: string;
  body: string;
  icon: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Card className="gap-6 py-6 shadow-sm [--card-spacing:--spacing(6)]">
      <CardHeader>
        <span className="mb-2 grid size-10 place-items-center rounded-full bg-accent text-accent-foreground">
          {icon}
        </span>
        <CardTitle>
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        </CardTitle>
        <CardDescription>{body}</CardDescription>
      </CardHeader>
      {children && <CardContent>{children}</CardContent>}
    </Card>
  );
}

function requestError(error: unknown, overrides: Partial<Record<number, string>>): string {
  const status = problemStatus(error);
  return (status !== undefined && overrides[status]) || problemMessage(error, site.locale);
}

export function SetupClosedNotice() {
  const copy = adminCopy[site.locale].setupClosed;
  return <AccessCard title={copy.title} body={copy.body} icon={<LockKeyhole aria-hidden />} />;
}

export function SetupForm() {
  const copy = adminCopy[site.locale];
  const setUp = useSetUpAdmin();
  const recheckSession = useRecheckAdminSession();
  const [values, setValues] = useState({ email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const update = (field: keyof typeof values) => (value: string) =>
    setValues((current) => ({ ...current, [field]: value }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (setUp.isPending) return;
    const parsed = adminSetupSchema.safeParse(values);
    const next: FieldErrors = parsed.success
      ? {}
      : fieldErrors(
          parsed.error,
          { email: copy.emailInvalid, password: copy.setup.passwordRule },
          copy.setup.passwordRule,
        );
    if (values.confirm !== values.password) next.confirm = copy.setup.mismatch;
    const form = event.currentTarget;
    flushSync(() => setErrors(next));
    if (!parsed.success || next.confirm) {
      focusFirstInvalid(form);
      return;
    }
    setUp.mutate(parsed.data, {
      onError: (error) => {
        const status = problemStatus(error);
        if (status === 403 || status === 409) void recheckSession();
      },
    });
  }

  return (
    <AccessCard title={copy.setup.title} body={copy.setup.body} icon={<KeyRound aria-hidden />}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <TextField
          id="admin-setup-email"
          required
          label={copy.emailLabel}
          type="email"
          autoComplete="username"
          value={values.email}
          onValueChange={update("email")}
          error={errors.email}
        />
        <TextField
          id="admin-setup-password"
          required
          label={copy.passwordLabel}
          type="password"
          autoComplete="new-password"
          value={values.password}
          onValueChange={update("password")}
          error={errors.password}
          hint={copy.setup.passwordHint}
        />
        <TextField
          id="admin-setup-confirm"
          required
          label={copy.setup.confirm}
          type="password"
          autoComplete="new-password"
          value={values.confirm}
          onValueChange={update("confirm")}
          error={errors.confirm}
        />
        {setUp.isError && (
          <p role="alert" className="text-sm text-destructive">
            {requestError(setUp.error, { 403: copy.setup.closed, 409: copy.setup.exists })}
          </p>
        )}
        <SubmitButton
          className="w-full"
          pending={setUp.isPending}
          label={copy.setup.submit}
          pendingLabel={copy.setup.submitting}
        />
      </form>
    </AccessCard>
  );
}

export function SignInForm() {
  const copy = adminCopy[site.locale];
  const signIn = useSignInAdmin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signIn.isPending) return;
    const parsed = adminSignInSchema.safeParse({ email, password });
    if (!parsed.success) {
      const form = event.currentTarget;
      flushSync(() =>
        setErrors(
          fieldErrors(
            parsed.error,
            { email: copy.emailInvalid, password: copy.signIn.passwordRequired },
            copy.signIn.passwordRequired,
          ),
        ),
      );
      focusFirstInvalid(form);
      return;
    }
    setErrors({});
    signIn.mutate(parsed.data);
  }

  return (
    <AccessCard
      title={copy.signIn.title}
      body={copy.signIn.body}
      icon={<LockKeyhole aria-hidden />}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <TextField
          id="admin-sign-in-email"
          required
          label={copy.emailLabel}
          type="email"
          autoComplete="username"
          value={email}
          onValueChange={setEmail}
          error={errors.email}
        />
        <TextField
          id="admin-sign-in-password"
          required
          label={copy.passwordLabel}
          type="password"
          autoComplete="current-password"
          value={password}
          onValueChange={setPassword}
          error={errors.password}
        />
        {signIn.isError && (
          <p role="alert" className="text-sm text-destructive">
            {requestError(signIn.error, { 401: copy.signIn.failed })}
          </p>
        )}
        <SubmitButton
          className="w-full"
          pending={signIn.isPending}
          label={copy.signIn.submit}
          pendingLabel={copy.signIn.submitting}
        />
      </form>
    </AccessCard>
  );
}
