import { readPublicFile } from "@/lib/storage";

export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const file = await readPublicFile(path);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file.body), {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      // A PDF opens in the browser's viewer without access to the site.
      ...(file.contentType === "application/pdf" && { "Content-Security-Policy": "sandbox", "Content-Disposition": "inline" }),
    },
  });
}
