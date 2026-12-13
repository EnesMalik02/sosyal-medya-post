import { POST_LIST_LIMIT, type CreatePostInput, type Member, type Post } from "@app/contracts";
import { ForbiddenError, NotFoundError } from "../../lib/errors.ts";
import type { PostsRepository } from "./posts.repository.ts";

export class PostsService {
  readonly #repository: PostsRepository;

  constructor(repository: PostsRepository) {
    this.#repository = repository;
  }

  list(): Promise<Post[]> {
    return this.#repository.list(POST_LIST_LIMIT);
  }

  create(member: Member, input: CreatePostInput): Promise<Post> {
    return this.#repository.create(member.id, input.text);
  }

  async delete(member: Member, id: string): Promise<void> {
    const post = await this.#repository.findOwner(id);
    if (!post) throw new NotFoundError("Bu yazı bulunamadı.");
    if (post.memberId !== member.id)
      throw new ForbiddenError("Yalnızca kendi yazını silebilirsin.");
    if (!(await this.#repository.delete(id, member.id))) {
      throw new NotFoundError("Bu yazı bulunamadı.");
    }
  }
}
