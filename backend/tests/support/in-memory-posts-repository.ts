import { randomUUID } from "node:crypto";
import type { Post } from "@app/contracts";
import type { PostRecord, PostsRepository } from "../../src/features/posts/posts.repository.ts";
import type { InMemoryMembersRepository } from "./in-memory-members-repository.ts";

export class InMemoryPostsRepository implements PostsRepository {
  readonly posts: Post[] = [];
  readonly #members: InMemoryMembersRepository;

  constructor(members: InMemoryMembersRepository) {
    this.#members = members;
  }

  list(limit: number): Promise<Post[]> {
    return Promise.resolve(this.posts.slice(0, limit));
  }

  create(memberId: string, text: string, createdAt = new Date()): Promise<Post> {
    const account = this.#members.accounts.find((item) => item.id === memberId);
    if (!account) return Promise.reject(new Error("Unknown member."));
    const post: Post = {
      id: randomUUID(),
      text,
      createdAt: createdAt.toISOString(),
      author: { id: account.id, username: account.username },
    };
    this.posts.unshift(post);
    return Promise.resolve(post);
  }

  findOwner(id: string): Promise<PostRecord | undefined> {
    const post = this.posts.find((item) => item.id === id);
    return Promise.resolve(post && { id: post.id, memberId: post.author.id });
  }

  delete(id: string, memberId: string): Promise<boolean> {
    const index = this.posts.findIndex((post) => post.id === id && post.author.id === memberId);
    if (index >= 0) this.posts.splice(index, 1);
    return Promise.resolve(index >= 0);
  }
}
