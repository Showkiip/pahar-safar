import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/vendor", "/bookings", "/api", "/search"] },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
