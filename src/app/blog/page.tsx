import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogIndex, indexMetadata, pageNumber } from "@/components/blog-index";
import { getPublishedPosts } from "@/lib/blog-queries";
import { t } from "@/lib/strings";

type Props = { searchParams: Promise<{ page?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const page = pageNumber((await searchParams).page) ?? 1;
  const { total } = await getPublishedPosts({ page });
  return indexMetadata("/blog", t.blog.indexTitle, t.blog.indexDescription, page, total > 0);
}

export default async function BlogPage({ searchParams }: Props) {
  const page = pageNumber((await searchParams).page);
  if (!page) notFound();
  const result = await getPublishedPosts({ page });
  if (page > result.pages) notFound();
  return <BlogIndex page={page} result={result} />;
}
