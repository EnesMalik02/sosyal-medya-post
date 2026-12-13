import { apiDelete, apiRequest, jsonBody } from "@/lib/api-client";
import {
  createPostSchema,
  postListSchema,
  postSchema,
  type CreatePostInput,
  type Post,
} from "@/lib/contracts";

export { POST_TEXT_MAX_LENGTH, type Post } from "@/lib/contracts";

export function listPosts(): Promise<Post[]> {
  return apiRequest("/posts", postListSchema);
}

export function listAdminPosts(): Promise<Post[]> {
  return apiRequest("/admin/posts", postListSchema);
}

export function createPost(input: CreatePostInput): Promise<Post> {
  return apiRequest("/posts", postSchema, jsonBody("POST", createPostSchema.parse(input)));
}

export function deletePost(id: string): Promise<void> {
  return apiDelete(`/posts/${encodeURIComponent(id)}`);
}
