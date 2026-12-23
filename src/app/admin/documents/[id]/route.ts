import { prisma } from "@/lib/db";
import { can } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { readPrivateDocument } from "@/lib/storage";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  // Business registrations and licences are identity papers too: the same staff who
  // open KYC files may open them, and nobody else.
  if (!can(user?.role, "kyc.review")) return new Response("Not found", { status: 404 });

  const { id } = await params;
  const doc = await prisma.vendorDocument.findUnique({ where: { id } });
  const body = doc && (await readPrivateDocument(doc.storageKey).catch(() => null));
  if (!doc || !body) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": doc.contentType,
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      // A PDF opens in the browser's viewer without access to the admin site.
      "Content-Security-Policy": "sandbox",
      "Referrer-Policy": "no-referrer",
    },
  });
}
