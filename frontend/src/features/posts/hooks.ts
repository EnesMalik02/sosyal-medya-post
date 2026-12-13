import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminQueryKey } from "@/features/admin";
import { createPost, deletePost, listAdminPosts, listPosts } from "./api";

const postsKey = ["posts"] as const;

export function usePosts() {
  return useQuery({ queryKey: postsKey, queryFn: listPosts, refetchInterval: 30_000 });
}

export function useAdminPosts() {
  return useQuery({ queryKey: adminQueryKey("posts"), queryFn: listAdminPosts });
}

function usePostsMutation<Input, Output>(mutationFn: (input: Input) => Promise<Output>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: postsKey }),
  });
}

export function useCreatePost() {
  return usePostsMutation(createPost);
}

export function useDeletePost() {
  return usePostsMutation(deletePost);
}
