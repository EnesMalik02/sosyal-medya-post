import { MessageCircle } from "lucide-react";
import { PanelEmpty, PanelError, PanelLoading } from "@/features/admin";
import { formatDateTime } from "@/lib/format";
import { useAdminPosts } from "../hooks";

export function AdminPosts() {
  const posts = useAdminPosts();
  if (posts.isPending) return <PanelLoading label="Paylaşımlar yükleniyor" />;
  if (posts.isError) return <PanelError error={posts.error} onRetry={() => void posts.refetch()} />;
  if (posts.data.length === 0) {
    return (
      <PanelEmpty
        icon={MessageCircle}
        title="Henüz paylaşım yok"
        body="Üyeler yazı paylaştığında burada görünür."
      />
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Toplam {posts.data.length} paylaşım, en yeniden eskiye.
      </p>
      <ul aria-label="Tüm paylaşımlar" className="divide-y rounded-xl border bg-card px-4">
        {posts.data.map((post) => (
          <li key={post.id} className="space-y-1 py-4">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-semibold">@{post.author.username}</span>
              <time dateTime={post.createdAt} className="text-xs text-muted-foreground">
                {formatDateTime(post.createdAt)}
              </time>
            </div>
            <p className="text-sm break-words whitespace-pre-line">{post.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
