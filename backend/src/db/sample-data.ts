import type { MembersRepository } from "../features/members/members.repository.ts";
import type { PostsRepository } from "../features/posts/posts.repository.ts";
import type { Logger } from "../lib/logger.ts";

export interface SampleDataTargets {
  members: MembersRepository;
  posts: PostsRepository;
}

const MINUTE_MS = 60 * 1000;
const UNUSABLE_PASSWORD_HASH = "!";

interface SamplePost {
  username: string;
  text: string;
  minutesAgo: number;
}

const samplePosts: readonly SamplePost[] = [
  { username: "ece", text: "Kadıköy'de yağmur başladı, şemsiyem tabii ki evde.", minutesAgo: 6 },
  {
    username: "deniz",
    text: "Sabah simidi aldım, martı yarısını kaptı. Adil takas.",
    minutesAgo: 35,
  },
  {
    username: "baris",
    text: "Bugün ilk kez 10 km koştum. Yarın bacaklarım beni affetmez.",
    minutesAgo: 95,
  },
  { username: "mert", text: "İlk postum bu. Merhaba, Cıvıl!", minutesAgo: 190 },
  {
    username: "zeynep",
    text: "Pazardan aldığım domatesler bayram etti. Tuz bile gerekmedi.",
    minutesAgo: 420,
  },
  {
    username: "ece",
    text: "Kitabın son 30 sayfası kaldı ama bitmesini hiç istemiyorum.",
    minutesAgo: 1500,
  },
];

export async function seedSampleData(
  targets: SampleDataTargets,
  logger: Logger,
  now = Date.now(),
): Promise<boolean> {
  if ((await targets.posts.list(1)).length > 0) return false;
  const memberIds = new Map<string, string>();
  for (const sample of samplePosts) {
    if (!memberIds.has(sample.username)) {
      const member = await targets.members.create(sample.username, UNUSABLE_PASSWORD_HASH);
      if (member) memberIds.set(sample.username, member.id);
    }
    const memberId = memberIds.get(sample.username);
    if (!memberId) continue;
    await targets.posts.create(
      memberId,
      sample.text,
      new Date(now - sample.minutesAgo * MINUTE_MS),
    );
  }
  logger.info("Development sample posts added.", { posts: samplePosts.length });
  return true;
}
