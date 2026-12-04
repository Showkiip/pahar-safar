import Link from "next/link";
import type { PostCardData } from "@/lib/blog-queries";
import { formatDate } from "@/lib/format";
import { t } from "@/lib/strings";
import { Photo } from "./photo";

function PostMeta({ post }: { post: PostCardData }) {
  return (
    <p className="mt-2 text-xs text-muted">
      {post.publishedAt && <time dateTime={post.publishedAt.toISOString()}>{formatDate(post.publishedAt)}</time>}
      {" · "}
      {t.blog.readTime(post.readingMinutes)}
    </p>
  );
}

export function PostCard({ post }: { post: PostCardData }) {
  return (
    <Link href={`/blog/${post.slug}`} className="group block">
      <div className="relative aspect-[1200/630] overflow-hidden rounded-lg bg-gray-100">
        <Photo src={post.coverPhoto ?? undefined} alt={post.coverAlt ?? ""} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
      </div>
      <p className="mt-3 text-xs font-semibold text-accent">{t.blog.topics[post.topic].name}</p>
      <h3 className="mt-1 line-clamp-2 font-semibold group-hover:underline">{post.title}</h3>
      <p className="mt-1 line-clamp-2 text-sm text-muted">{post.excerpt}</p>
      <PostMeta post={post} />
    </Link>
  );
}

export function FeaturedPost({ post }: { post: PostCardData }) {
  return (
    <Link href={`/blog/${post.slug}`} className="group grid items-center gap-5 md:grid-cols-2 md:gap-8">
      <div className="relative aspect-[1200/630] overflow-hidden rounded-lg bg-gray-100">
        <Photo src={post.coverPhoto ?? undefined} alt={post.coverAlt ?? ""} sizes="(min-width: 768px) 50vw, 100vw" eager />
      </div>
      <div>
        <p className="text-xs font-semibold text-accent">{t.blog.topics[post.topic].name}</p>
        <h2 className="mt-1 text-xl font-bold group-hover:underline md:text-2xl">{post.title}</h2>
        <p className="mt-2 text-sm leading-6 text-muted">{post.excerpt}</p>
        <PostMeta post={post} />
      </div>
    </Link>
  );
}

export function PostGrid({ posts }: { posts: PostCardData[] }) {
  return (
    <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((post) => (
        <PostCard key={post.id} post={post} />
      ))}
    </div>
  );
}
