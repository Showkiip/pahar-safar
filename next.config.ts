import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Photos are posted through server actions: up to 8 photos at 5 MB each.
  experimental: { serverActions: { bodySizeLimit: "45mb" } },
};

export default nextConfig;
