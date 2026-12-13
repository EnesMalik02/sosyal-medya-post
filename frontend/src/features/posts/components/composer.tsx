import { useState, type FormEvent, type KeyboardEvent } from "react";
import { SubmitButton } from "@/components/form/submit-button";
import { Link } from "@/components/navigation/link";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useMemberSession } from "@/features/members";
import { userMessage } from "@/lib/user-message";
import { cn } from "@/lib/utils";
import { POST_TEXT_MAX_LENGTH } from "../api";
import { useCreatePost } from "../hooks";

const WARNING_LEFT = 20;

function SignedOutPrompt() {
  return (
    <div className="rounded-3xl border border-dashed border-foreground/25 p-6">
      <p className="font-heading text-xl leading-snug font-bold">
        Yazmak için önce bir hesap lazım.
      </p>
      <p className="mt-2 text-muted-foreground">
        Okumak için hesap gerekmiyor, ama paylaşmak için kısa bir kayıt yeter.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link
          to="/kayit"
          className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground transition-transform duration-200 ease-standard hover:-translate-y-0.5 active:scale-95"
        >
          Hesap aç
        </Link>
        <Link
          to="/giris"
          className="inline-flex min-h-11 items-center rounded-full border border-foreground/25 px-5 text-sm font-semibold transition-colors hover:bg-secondary"
        >
          Giriş yap
        </Link>
      </div>
    </div>
  );
}

function ComposerForm({ username }: { username: string }) {
  const [text, setText] = useState("");
  const createPost = useCreatePost();
  const trimmed = text.trim();
  const left = POST_TEXT_MAX_LENGTH - text.length;

  function publish() {
    if (!trimmed || createPost.isPending) return;
    createPost.mutate({ text: trimmed }, { onSuccess: () => setText("") });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    publish();
  }

  function submitWithShortcut(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      publish();
    }
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="space-y-3 rounded-3xl border bg-card p-4 shadow-[0_14px_34px_-22px_rgb(0_0_0/0.35)] sm:p-5"
    >
      <label htmlFor="post-text" className="block text-sm font-bold">
        Ne düşünüyorsun, @{username}?
      </label>
      <Textarea
        id="post-text"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={submitWithShortcut}
        maxLength={POST_TEXT_MAX_LENGTH}
        rows={3}
        placeholder="Kısa yaz, herkes görsün…"
        aria-describedby="post-text-count"
        aria-invalid={createPost.isError || undefined}
        className="min-h-24 resize-none rounded-2xl border-0 bg-secondary/70 p-3 text-base md:text-base dark:bg-secondary/70"
      />
      <div className="flex items-center justify-between gap-3">
        <p
          id="post-text-count"
          className={cn(
            "text-sm tabular-nums",
            left <= WARNING_LEFT ? "font-bold text-destructive" : "text-muted-foreground",
          )}
        >
          {left} karakter kaldı
        </p>
        <SubmitButton
          pending={createPost.isPending}
          disabled={!trimmed}
          label="Paylaş"
          pendingLabel="Paylaşılıyor…"
          className="h-11 rounded-full bg-brand px-6 text-base font-bold text-brand-foreground hover:bg-brand/90"
        />
      </div>
      {createPost.isError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {userMessage(createPost.error)}
        </p>
      )}
    </form>
  );
}

export function Composer() {
  const session = useMemberSession();
  if (session.isPending) return <Skeleton className="h-52 rounded-3xl" />;
  const member = session.data?.member;
  return member ? <ComposerForm username={member.username} /> : <SignedOutPrompt />;
}
