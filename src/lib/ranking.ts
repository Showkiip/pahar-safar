export type RankInput = {
  ratingAvg: number;
  reviewCount: number;
  avgResponseMins: number | null;
  cancellationRate: number;
};

// Shrinks small samples toward an average rating, so one 5-star review does not
// outrank a long record of 4.8s.
const PRIOR_RATING = 4;
const PRIOR_WEIGHT = 5;

export function rankScore({ ratingAvg, reviewCount, avgResponseMins, cancellationRate }: RankInput) {
  const adjusted = (PRIOR_RATING * PRIOR_WEIGHT + ratingAvg * reviewCount) / (PRIOR_WEIGHT + reviewCount);
  const rating = adjusted / 5;
  const volume = Math.min(1, Math.log10(reviewCount + 1) / 2);
  const response = avgResponseMins === null ? 0.5 : Math.max(0, 1 - avgResponseMins / 1440);
  const reliability = 1 - Math.min(1, cancellationRate);
  return 0.6 * rating + 0.2 * volume + 0.1 * response + 0.1 * reliability;
}

export const TOP_RATED = { minRating: 4.7, minReviews: 5, maxCancellationRate: 0.05 };

export function qualifiesTopRated(rating: number, reviews: number, cancellationRate: number) {
  return (
    reviews >= TOP_RATED.minReviews &&
    rating >= TOP_RATED.minRating &&
    cancellationRate <= TOP_RATED.maxCancellationRate
  );
}
