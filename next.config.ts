import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
const isProd = process.env.NODE_ENV === "production";

// Live chat connects to Pusher, or to a self-hosted Pusher-compatible server when
// PUSHER_HOST is set (read when the site is built).
const realtimeHosts = process.env.PUSHER_HOST
  ? [process.env.PUSHER_TLS === "false" ? "ws" : "wss", process.env.PUSHER_TLS === "false" ? "http" : "https"]
      .map((scheme) => `${scheme}://${process.env.PUSHER_HOST}${process.env.PUSHER_PORT ? `:${process.env.PUSHER_PORT}` : ""}`)
      .join(" ")
  : "wss://*.pusher.com https://*.pusher.com";

// Everything else the site loads comes from its own domain, so the policy allows only that.
// Inline scripts stay allowed because Next.js streams its page data inline.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  `connect-src 'self' ${realtimeHosts}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // Browsers remember for two years to use HTTPS only. Sent only by the production build.
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

const nextConfig: NextConfig = {
  // Hostinger and other Node hosts run the self-contained server in .next/standalone.
  output: "standalone",
  poweredByHeader: false,
  // Uploads live in STORAGE_DIR at runtime and must never be copied into a build.
  outputFileTracingExcludes: { "/*": ["./storage/**/*", "./src/**/*.test.ts"] },
  // Photos are posted through server actions: up to 8 photos at 5 MB each.
  experimental: { serverActions: { bodySizeLimit: "45mb" } },
  async headers() {
    // Uploaded PDFs open in the browser's viewer with no access to the site. Later rules
    // override the same header from earlier ones.
    const sandbox = [{ key: "Content-Security-Policy", value: "sandbox" }];
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/uploads/listing-files/:path*", headers: sandbox },
      { source: "/api/chat/files/:path*", headers: sandbox },
      // Identity (KYC) and business documents that staff open: no access to the admin site.
      { source: "/admin/kyc-documents/:path*", headers: sandbox },
      { source: "/admin/documents/:path*", headers: sandbox },
      // The mobile app's API signs in with a token header, never cookies, so any origin
      // may call it (the app's web preview runs on another port).
      {
        source: "/api/mobile/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Authorization, Content-Type, Accept" },
          { key: "Access-Control-Max-Age", value: "86400" },
        ],
      },
    ];
  },
};

export default nextConfig;
