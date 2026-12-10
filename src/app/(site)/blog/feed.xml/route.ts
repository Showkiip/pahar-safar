import { prisma } from "@/lib/db";
import { absoluteUrl } from "@/lib/seo";
import { t } from "@/lib/strings";

export const dynamic = "force-dynamic";

function xml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export async function GET() {
  const posts = await prisma.post.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { publishedAt: "desc" },
    take: 30,
    select: { slug: true, title: true, excerpt: true, publishedAt: true, topic: true },
  });

  const items = posts
    .map((post) => {
      const url = absoluteUrl(`/blog/${post.slug}`);
      return `<item><title>${xml(post.title)}</title><link>${url}</link><guid>${url}</guid><description>${xml(post.excerpt)}</description><category>${xml(t.blog.topics[post.topic].name)}</category><pubDate>${post.publishedAt?.toUTCString()}</pubDate></item>`;
    })
    .join("");

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${xml(t.blog.indexTitle)}</title><link>${absoluteUrl("/blog")}</link><description>${xml(t.blog.indexDescription)}</description><language>en</language><atom:link href="${absoluteUrl("/blog/feed.xml")}" rel="self" type="application/rss+xml"/>${items}</channel></rss>`;

  return new Response(body, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
