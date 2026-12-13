import type { z } from "zod";

export type FieldErrors = Record<string, string>;

export function fieldErrors(
  error: z.ZodError,
  messages: Readonly<Record<string, string>>,
  fallback: string,
): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const path = issue.path.join(".");
    errors[path] ??= messages[path] ?? messages[String(issue.path[0])] ?? fallback;
  }
  return errors;
}

export function focusFirstInvalid(form: HTMLFormElement): void {
  form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}
