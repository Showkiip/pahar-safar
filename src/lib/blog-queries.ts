import type { PostTopic, Prisma } from "@prisma/client";
import { cache } from "react";
import { prisma } from "./db";

export const BLOG_PAGE_SIZE = 12;

export const postCardSelect = {
  id: true,
  slug: true,
  title: true,
  excerpt: true,
  topic: true,
  coverPhoto: true,
  coverAlt: true,
  readingMinutes: true,
  publishedAt: true,
} satisfies Prisma.PostSelect;

export type PostCardData = Prisma.PostGetPayload<{ select: typeof postCardSelect }>;

const NEWEST: Prisma.PostOrderByWithRelationInput[] = [{ publishedAt: "desc" }, { id: "asc" }];

export async function getPublishedPosts({ topic, page }: { topic?: PostTopic; page: number }) {
  const where: Prisma.PostWhereInput = { status: "PUBLISHED", topic };
  const [items, total] = await Promise.all([
    prisma.post.findMany({ where, select: postCardSelect, orderBy: NEWEST, take: BLOG_PAGE_SIZE, skip: (page - 1) * BLOG_PAGE_SIZE }),
    prisma.post.count({ where }),
  ]);
  return { items, total, pages: Math.max(1, Math.ceil(total / BLOG_PAGE_SIZE)) };
}

export function getLatestPosts(take: number) {
  return prisma.post.findMany({ where: { status: "PUBLISHED" }, select: postCardSelect, orderBy: NEWEST, take });
}

export function getPostsForLocation(path: string, take: number) {
  return prisma.post.findMany({
    where: { status: "PUBLISHED", location: { OR: [{ path }, { path: { startsWith: `${path}/` } }] } },
    select: postCardSelect,
    orderBy: NEWEST,
    take,
  });
}

export const getPostBySlug = cache((slug: string) =>
  prisma.post.findUnique({
    where: { slug },
    include: { location: { select: { id: true, name: true, path: true } }, category: { select: { key: true, slug: true } } },
  }),
);

// Same topic or destination first, then the newest articles to fill the row.
export async function getRelatedPosts(post: { id: string; topic: PostTopic; locationId: string | null }, take: number) {
  const close = await prisma.post.findMany({
    where: {
      status: "PUBLISHED",
      id: { not: post.id },
      OR: [{ topic: post.topic }, ...(post.locationId ? [{ locationId: post.locationId }] : [])],
    },
    select: postCardSelect,
    orderBy: NEWEST,
    take,
  });
  if (close.length === take) return close;
  const others = await prisma.post.findMany({
    where: { status: "PUBLISHED", id: { notIn: [post.id, ...close.map((p) => p.id)] } },
    select: postCardSelect,
    orderBy: NEWEST,
    take: take - close.length,
  });
  return [...close, ...others];
}
