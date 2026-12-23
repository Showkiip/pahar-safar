import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogIndex, indexMetadata, pageNumber } from "@/components/blog-index";
import { topicFromSlug, TOPIC_SLUGS } from "@/lib/blog";
import { getPublishedPosts } from "@/lib/blog-queries";
import { t } from "@/lib/strings";

type Props = { params: Promise<{ topic: string }>; searchParams: Promise<{ page?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const topic = topicFromSlug((await params).topic);
  if (!topic) return {};
  const page = pageNumber((await searchParams).page) ?? 1;
  const { total } = await getPublishedPosts({ topic, page });
  const copy = t.blog.topics[topic];
  return indexMetadata(`/blog/topic/${TOPIC_SLUGS[topic]}`, t.blog.topicTitle(copy.name), copy.description, page, total > 0);
}

export default async function BlogTopicPage({ params, searchParams }: Props) {
  const topic = topicFromSlug((await params).topic);
  const page = pageNumber((await searchParams).page);
  if (!topic || !page) notFound();
  const result = await getPublishedPosts({ topic, page });
  if (page > result.pages) notFound();
  return <BlogIndex topic={topic} page={page} result={result} />;
}
