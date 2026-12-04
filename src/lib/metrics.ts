import { prisma } from "./db";
import { qualifiesTopRated, rankScore } from "./ranking";

// Rating, response time, cancellation rate, level and rank are stored
// denormalized so search can sort on an index. Call after anything that moves them.
export async function refreshListingRating(listingId: string) {
  const stats = await prisma.review.aggregate({
    where: { listingId, hidden: false },
    _avg: { rating: true },
    _count: true,
  });
  const listing = await prisma.listing.update({
    where: { id: listingId },
    data: { ratingAvg: stats._avg.rating ?? 0, reviewCount: stats._count },
    select: { vendorId: true },
  });
  await refreshVendor(listing.vendorId);
}

export async function refreshVendor(vendorId: string) {
  const [responded, confirmed, vendorCancelled, reviews, vendor] = await Promise.all([
    prisma.booking.findMany({
      where: { listing: { vendorId }, respondedAt: { not: null } },
      select: { createdAt: true, respondedAt: true },
    }),
    prisma.booking.count({ where: { listing: { vendorId }, confirmedAt: { not: null } } }),
    prisma.booking.count({
      where: { listing: { vendorId }, confirmedAt: { not: null }, status: "CANCELLED", cancelledBy: "VENDOR" },
    }),
    prisma.review.aggregate({ where: { listing: { vendorId }, hidden: false }, _avg: { rating: true }, _count: true }),
    prisma.vendor.findUniqueOrThrow({ where: { id: vendorId }, select: { verificationStatus: true } }),
  ]);

  const avgResponseMins = responded.length
    ? Math.round(
        responded.reduce((sum, b) => sum + (b.respondedAt!.getTime() - b.createdAt.getTime()) / 60_000, 0) /
          responded.length,
      )
    : null;
  const cancellationRate = confirmed ? vendorCancelled / confirmed : 0;

  const approved = vendor.verificationStatus === "APPROVED";
  const topRated = approved && qualifiesTopRated(reviews._avg.rating ?? 0, reviews._count, cancellationRate);

  await prisma.vendor.update({
    where: { id: vendorId },
    data: { avgResponseMins, cancellationRate, level: topRated ? "TOP_RATED" : approved ? "VERIFIED" : "NEW" },
  });

  const listings = await prisma.listing.findMany({
    where: { vendorId },
    select: { id: true, ratingAvg: true, reviewCount: true },
  });
  await prisma.$transaction(
    listings.map((l) =>
      prisma.listing.update({
        where: { id: l.id },
        data: {
          rankScore: rankScore({
            ratingAvg: l.ratingAvg,
            reviewCount: l.reviewCount,
            avgResponseMins,
            cancellationRate,
          }),
        },
      }),
    ),
  );
}
