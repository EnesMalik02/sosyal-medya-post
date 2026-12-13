import { MessageCircleDashed, RotateCw, TriangleAlert } from "lucide-react";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMemberSession } from "@/features/members";
import { userMessage } from "@/lib/user-message";
import { usePosts } from "../hooks";
import { PostCard } from "./post-card";

const PLACEHOLDER_ROWS = ["first", "second", "third"];

function FeedLoading() {
  return (
    <div role="status" aria-label="Yazılar yükleniyor" className="space-y-4">
      {PLACEHOLDER_ROWS.map((row) => (
        <div key={row} className="space-y-3 rounded-3xl border bg-card p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <Skeleton className="h-4 w-32" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}

function FeedEmpty() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-foreground/25 px-6 py-12 text-center">
      <MessageCircleDashed className="size-9 text-muted-foreground" aria-hidden />
      <p className="font-heading text-xl font-bold">Akış şimdilik sessiz.</p>
      <p className="max-w-xs text-muted-foreground">İlk yazıyı sen paylaş, herkes görsün.</p>
    </div>
  );
}

function FeedError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Alert variant="destructive">
      <TriangleAlert aria-hidden />
      <AlertTitle>Yazılar yüklenemedi</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
      <AlertAction>
        <Button variant="outline" className="min-h-11" onClick={onRetry}>
          <RotateCw aria-hidden />
          Tekrar dene
        </Button>
      </AlertAction>
    </Alert>
  );
}

export function Feed() {
  const posts = usePosts();
  const memberId = useMemberSession().data?.member?.id;

  if (posts.isPending) return <FeedLoading />;
  if (posts.isError) {
    return <FeedError message={userMessage(posts.error)} onRetry={() => void posts.refetch()} />;
  }
  if (posts.data.length === 0) return <FeedEmpty />;
  return (
    <ul aria-label="Tüm yazılar" className="space-y-4">
      {posts.data.map((post, index) => (
        <PostCard key={post.id} post={post} own={post.author.id === memberId} index={index} />
      ))}
    </ul>
  );
}
