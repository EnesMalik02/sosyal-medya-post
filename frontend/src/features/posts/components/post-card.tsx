import { Trash2 } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import { userMessage } from "@/lib/user-message";
import { cn } from "@/lib/utils";
import type { Post } from "../api";
import { useDeletePost } from "../hooks";

interface PostCardProps {
  post: Post;
  own: boolean;
  index: number;
}

const MAX_STAGGER = 8;

function DeleteControl({ post }: { post: Post }) {
  const [confirming, setConfirming] = useState(false);
  const deletePost = useDeletePost();

  if (!confirming) {
    return (
      <Button
        variant="ghost"
        className="-mr-2 min-h-11 rounded-full px-3 text-sm font-semibold text-muted-foreground hover:text-destructive"
        onClick={() => setConfirming(true)}
        aria-label={`Yazını sil: ${post.text.slice(0, 40)}`}
      >
        <Trash2 aria-hidden />
        Sil
      </Button>
    );
  }
  return (
    <div role="group" aria-label="Silmeyi onayla" className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">Bu yazı silinsin mi?</span>
      <Button
        variant="outline"
        className="min-h-11 rounded-full px-4"
        disabled={deletePost.isPending}
        onClick={() => {
          deletePost.reset();
          setConfirming(false);
        }}
      >
        Vazgeç
      </Button>
      <Button
        variant="destructive"
        className="min-h-11 rounded-full px-4 font-bold"
        disabled={deletePost.isPending}
        onClick={() => deletePost.mutate(post.id)}
      >
        {deletePost.isPending ? "Siliniyor…" : "Evet, sil"}
      </Button>
      {deletePost.isError && (
        <p role="alert" className="w-full text-sm font-medium text-destructive">
          {userMessage(deletePost.error)}
        </p>
      )}
    </div>
  );
}

export function PostCard({ post, own, index }: PostCardProps) {
  return (
    <li
      className="animate-rise"
      style={{ "--delay": `${Math.min(index, MAX_STAGGER) * 60}ms` } as CSSProperties}
    >
      <article
        className={cn(
          "rounded-3xl border bg-card p-5 transition-shadow duration-200 hover:shadow-[0_14px_34px_-22px_rgb(0_0_0/0.4)]",
          own && "border-brand/70",
        )}
      >
        <header className="flex items-center gap-3">
          <span
            aria-hidden
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-full font-heading text-base font-extrabold",
              own ? "bg-brand text-brand-foreground" : "bg-secondary text-secondary-foreground",
            )}
          >
            {post.author.username.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">
              @{post.author.username}
              {own && (
                <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 align-middle text-xs font-semibold text-secondary-foreground">
                  sen
                </span>
              )}
            </p>
            <time
              dateTime={post.createdAt}
              title={formatDateTime(post.createdAt)}
              className="text-sm text-muted-foreground"
            >
              {formatRelativeTime(post.createdAt)}
            </time>
          </div>
        </header>
        <p className="mt-3 text-lg leading-snug font-medium break-words whitespace-pre-line">
          {post.text}
        </p>
        {own && (
          <footer className="mt-3 flex justify-end">
            <DeleteControl post={post} />
          </footer>
        )}
      </article>
    </li>
  );
}
