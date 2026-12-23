import { prisma } from "@/lib/db";
import { asStoredItinerary, signedItineraryUser } from "@/lib/itinerary-file";
import { getCurrentUser } from "@/lib/session";
import { readPrivateDocument } from "@/lib/storage";

// A vendor's PDF day-by-day plan. Only the traveller who posted the request and the
// vendor who sent the offer get it: signed in on the website, or with a signed link
// from the app.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const notFound = () => new Response("Not found", { status: 404 });
  const { id } = await params;
  const search = new URL(request.url).searchParams;
  let userId = search.has("s") ? signedItineraryUser(id, search) : (await getCurrentUser())?.id;
  // A signed link is only as good as the account: a suspended person loses it at once.
  if (userId && search.has("s")) {
    const holder = await prisma.user.findUnique({ where: { id: userId }, select: { suspendedAt: true } });
    if (!holder || holder.suspendedAt) userId = null;
  }
  if (!userId) return notFound();

  const offer = await prisma.offer.findUnique({
    where: { id },
    select: { itineraryFile: true, request: { select: { touristId: true } }, vendor: { select: { userId: true } } },
  });
  if (!offer || (offer.request.touristId !== userId && offer.vendor.userId !== userId)) return notFound();

  const file = asStoredItinerary(offer.itineraryFile);
  const body = file && (await readPrivateDocument(file.key).catch(() => null));
  if (!file || !body) return notFound();

  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${file.name.replace(/"/g, "")}"`,
      "Cache-Control": "private, max-age=600",
      "X-Content-Type-Options": "nosniff",
      // The PDF opens in the browser's viewer without access to the site.
      "Content-Security-Policy": "sandbox",
    },
  });
}
