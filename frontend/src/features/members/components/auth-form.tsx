import { useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { fieldErrors, focusFirstInvalid, type FieldErrors } from "@/components/form/field-errors";
import { TextField } from "@/components/form/form-field";
import { SubmitButton } from "@/components/form/submit-button";
import { Link } from "@/components/navigation/link";
import {
  MEMBER_PASSWORD_MAX_LENGTH,
  MEMBER_PASSWORD_MIN_LENGTH,
  MEMBER_USERNAME_MAX_LENGTH,
  registerMemberSchema,
  signInMemberSchema,
} from "@/lib/contracts";
import { navigate } from "@/lib/navigation";
import { userMessage } from "@/lib/user-message";
import { useRegisterMember, useSignInMember } from "../hooks";

export type AuthMode = "register" | "sign-in";

const copy = {
  register: {
    submit: "Hesap aç",
    pending: "Hesap açılıyor…",
    passwordAutocomplete: "new-password",
    passwordHint: `En az ${MEMBER_PASSWORD_MIN_LENGTH} karakter. Şifreyi sadece sen bilirsin.`,
    usernameHint: "Harf (a-z), rakam ve alt çizgi. Herkes bu adla görür seni.",
    schema: registerMemberSchema,
  },
  "sign-in": {
    submit: "Giriş yap",
    pending: "Giriş yapılıyor…",
    passwordAutocomplete: "current-password",
    passwordHint: undefined,
    usernameHint: undefined,
    schema: signInMemberSchema,
  },
} as const;

const fieldMessages = {
  register: {
    username: `Kullanıcı adı 3-${MEMBER_USERNAME_MAX_LENGTH} karakter olmalı; yalnızca a-z, rakam ve alt çizgi.`,
    password: `Şifre ${MEMBER_PASSWORD_MIN_LENGTH}-${MEMBER_PASSWORD_MAX_LENGTH} karakter olmalı.`,
  },
  "sign-in": {
    username: "Kullanıcı adını yaz.",
    password: "Şifreni yaz.",
  },
} as const;

export function AuthForm({ mode }: { mode: AuthMode }) {
  const text = copy[mode];
  const register = useRegisterMember();
  const signIn = useSignInMember();
  const action = mode === "register" ? register : signIn;
  const [values, setValues] = useState({ username: "", password: "" });
  const [errors, setErrors] = useState<FieldErrors>({});

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (action.isPending) return;
    const parsed = text.schema.safeParse(values);
    if (!parsed.success) {
      const form = event.currentTarget;
      flushSync(() =>
        setErrors(fieldErrors(parsed.error, fieldMessages[mode], fieldMessages[mode].username)),
      );
      focusFirstInvalid(form);
      return;
    }
    setErrors({});
    action.mutate(parsed.data, { onSuccess: () => navigate("/#akis") });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <TextField
        id="auth-username"
        label="Kullanıcı adı"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        maxLength={MEMBER_USERNAME_MAX_LENGTH}
        value={values.username}
        onValueChange={(username) => setValues((current) => ({ ...current, username }))}
        error={errors.username}
        hint={text.usernameHint}
      />
      <TextField
        id="auth-password"
        label="Şifre"
        type="password"
        autoComplete={text.passwordAutocomplete}
        required
        maxLength={MEMBER_PASSWORD_MAX_LENGTH}
        value={values.password}
        onValueChange={(password) => setValues((current) => ({ ...current, password }))}
        error={errors.password}
        hint={text.passwordHint}
      />
      {action.isError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {userMessage(action.error)}
        </p>
      )}
      <SubmitButton
        pending={action.isPending}
        label={text.submit}
        pendingLabel={text.pending}
        className="h-12 w-full rounded-full text-base font-bold"
      />
      <p className="text-center text-sm text-muted-foreground">
        {mode === "register" ? "Zaten hesabın var mı? " : "Henüz hesabın yok mu? "}
        <Link
          to={mode === "register" ? "/giris" : "/kayit"}
          className="inline-flex min-h-11 items-center font-bold text-foreground underline underline-offset-4"
        >
          {mode === "register" ? "Giriş yap" : "Hesap aç"}
        </Link>
      </p>
    </form>
  );
}
