import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hostinger and other Node hosts run the self-contained server in .next/standalone.
  output: "standalone",
  // Uploads live in STORAGE_DIR at runtime and must never be copied into a build.
  outputFileTracingExcludes: { "/*": ["./storage/**/*", "./src/**/*.test.ts"] },
  // Photos are posted through server actions: up to 8 photos at 5 MB each.
  experimental: { serverActions: { bodySizeLimit: "45mb" } },
};

export default nextConfig;
