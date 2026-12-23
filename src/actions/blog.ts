"use server";

import { Prisma, type PostTopic } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BLOG_LIMITS as L, POST_TOPICS, readingMinutes, slugify } from "@/lib/blog";
import { prisma } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { requirePermission } from "@/lib/session";
import { deletePublicFile, storePublicImage, UploadError, validateImages } from "@/lib/storage";
import { t } from "@/lib/strings";

const e = t.admin.blog.errors;

function text(fd: FormData, name: string) {
  return String(fd.get(name) ?? "").trim();
}

function isUniqueError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

// A draft only needs a title. Publishing, and updating a published article,
// requires everything a reader and a search engine will see.
export async function savePost(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  await requirePermission("blog.manage", "/admin/blog");

  const existing = id ? await prisma.post.findUnique({ where: { id } }) : null;
  if (id && !existing) return { error: t.admin.stale };

  const publishing = fd.get("intent") === "publish" || existing?.status === "PUBLISHED";
  const title = text(fd, "title");
  const excerpt = text(fd, "excerpt");
  const body = text(fd, "body");
  const topic = text(fd, "topic") as PostTopic;
  const locationId = text(fd, "locationId");
  const categoryId = text(fd, "categoryId");
  const authorName = text(fd, "authorName");
  const coverAlt = text(fd, "coverAlt");
  const metaTitle = text(fd, "metaTitle");
  const metaDescription = text(fd, "metaDescription");
  const coverFile = fd.get("cover");
  const newCover = coverFile instanceof File && coverFile.size > 0 ? coverFile : null;

  const slug = existing?.publishedAt ? existing.slug : slugify(text(fd, "slug") || title);

  const errors: Record<string, string> = {};
  if (title.length < L.titleMin || title.length > L.titleMax) errors.title = e.title(L.titleMin, L.titleMax);
  if (!slug) errors.slug = e.slug;
  if (!POST_TOPICS.includes(topic)) errors.topic = e.topic;
  if (authorName.length < L.authorMin || authorName.length > L.authorMax) errors.authorName = e.author(L.authorMin, L.authorMax);
  if (excerpt.length > L.excerptMax) errors.excerpt = e.tooLong(L.excerptMax);
  if (body.length > L.bodyMax) errors.body = e.tooLong(L.bodyMax);
  if (coverAlt.length > L.altMax) errors.coverAlt = e.tooLong(L.altMax);
  if (metaTitle.length > L.metaTitleMax) errors.metaTitle = e.tooLong(L.metaTitleMax);
  if (metaDescription.length > L.metaDescriptionMax) errors.metaDescription = e.tooLong(L.metaDescriptionMax);

  if (publishing) {
    if (excerpt.length < L.excerptMin) errors.excerpt = e.excerpt(L.excerptMin, L.excerptMax);
    if (body.length < L.bodyMin) errors.body = e.body(L.bodyMin);
    if (!newCover && !existing?.coverPhoto) errors.cover = e.cover;
    if (!coverAlt) errors.coverAlt = e.coverAlt;
  }

  if (locationId && !(await prisma.location.findUnique({ where: { id: locationId }, select: { id: true } }))) {
    errors.locationId = e.location;
  }
  if (categoryId && !(await prisma.category.findFirst({ where: { id: categoryId, active: true }, select: { id: true } }))) {
    errors.categoryId = e.category;
  }
  if (slug && !errors.slug) {
    const owner = await prisma.post.findUnique({ where: { slug }, select: { id: true } });
    if (owner && owner.id !== id) errors.slug = e.slugTaken;
  }

  let inspected: Awaited<ReturnType<typeof validateImages>> = [];
  if (newCover) {
    try {
      inspected = await validateImages([newCover]);
    } catch (error) {
      if (!(error instanceof UploadError)) throw error;
      errors.cover = error.message;
    }
  }
  if (Object.keys(errors).length) return { error: t.common.fixErrors, fieldErrors: errors };

  const storedCover = inspected.length ? await storePublicImage(inspected[0], "blog") : null;

  const data = {
    slug,
    title,
    excerpt,
    body,
    topic,
    authorName,
    coverAlt: coverAlt || null,
    metaTitle: metaTitle || null,
    metaDescription: metaDescription || null,
    readingMinutes: readingMinutes(body),
    locationId: locationId || null,
    categoryId: categoryId || null,
    ...(storedCover ? { coverPhoto: storedCover } : {}),
    status: publishing ? ("PUBLISHED" as const) : ("DRAFT" as const),
    publishedAt: publishing ? (existing?.publishedAt ?? new Date()) : (existing?.publishedAt ?? null),
  };

  let savedId: string;
  try {
    savedId = id ? (await prisma.post.update({ where: { id }, data })).id : (await prisma.post.create({ data })).id;
  } catch (error) {
    if (storedCover) await deletePublicFile(storedCover);
    if (isUniqueError(error)) return { error: t.common.fixErrors, fieldErrors: { slug: e.slugTaken } };
    throw error;
  }
  if (storedCover && existing?.coverPhoto) await deletePublicFile(existing.coverPhoto);

  revalidatePath("/", "layout");
  redirect(`/admin/blog/${savedId}/edit?saved=${publishing ? "published" : "draft"}`);
}

export async function unpublishPost(id: string): Promise<FormState> {
  await requirePermission("blog.manage", "/admin/blog");
  const { count } = await prisma.post.updateMany({ where: { id, status: "PUBLISHED" }, data: { status: "DRAFT" } });
  if (!count) return { error: t.admin.stale };
  revalidatePath("/", "layout");
  return {};
}

// Only drafts can be deleted, so a live article takes two deliberate steps to remove.
export async function deletePost(id: string): Promise<FormState> {
  await requirePermission("blog.manage", "/admin/blog");
  const post = await prisma.post.findUnique({ where: { id }, select: { coverPhoto: true, status: true } });
  if (!post) return { error: t.admin.stale };
  if (post.status !== "DRAFT") return { error: t.admin.blogAdmin.onlyDrafts };
  const { count } = await prisma.post.deleteMany({ where: { id, status: "DRAFT" } });
  if (!count) return { error: t.admin.stale };
  if (post.coverPhoto) await deletePublicFile(post.coverPhoto);
  revalidatePath("/", "layout");
  return {};
}
