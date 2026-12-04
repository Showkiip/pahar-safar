import type { VendorLevel } from "@prisma/client";
import Link from "next/link";
import { formatPrice } from "@/lib/format";
import type { ListingCardData } from "@/lib/queries";
import { t } from "@/lib/strings";
import { Photo } from "./photo";

export function LevelBadge({ level }: { level: VendorLevel }) {
  const style = level === "TOP_RATED" ? "bg-accent text-white" : "bg-accent-soft text-accent-dark";
  if (level === "NEW") return <span className="text-xs text-muted">{t.levels.NEW}</span>;
  return <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${style}`}>{t.levels[level]}</span>;
}

export function Rating({ value, count }: { value: number; count: number }) {
  if (!count) return <span className="text-sm font-medium text-muted">{t.card.newListing}</span>;
  return (
    <span className="text-sm">
      <span aria-hidden="true">★ </span>
      <span className="font-semibold">{value.toFixed(1)}</span> <span className="text-muted">({count})</span>
    </span>
  );
}

export function ListingCard({ listing }: { listing: ListingCardData }) {
  return (
    <Link href={`/listing/${listing.slug}`} className="block group">
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-gray-100">
        <Photo
          src={listing.photos[0]}
          alt={listing.title}
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, (min-width: 420px) 50vw, 100vw"
        />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="truncate text-sm font-semibold">{listing.vendor.displayName}</span>
        <LevelBadge level={listing.vendor.level} />
      </div>
      <h3 className="mt-1 line-clamp-2 text-sm group-hover:underline">{listing.title}</h3>
      <div className="mt-1">
        <Rating value={listing.ratingAvg} count={listing.reviewCount} />
      </div>
      {listing.startingPrice !== null && (
        <p className="mt-1 text-sm">
          <span className="text-muted">{t.card.startingAt} </span>
          <span className="font-semibold">{formatPrice(listing.startingPrice)}</span>
        </p>
      )}
    </Link>
  );
}

export function ListingGrid({ listings }: { listings: ListingCardData[] }) {
  return (
    <div className="grid grid-cols-1 gap-x-5 gap-y-8 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
      {listings.map((l) => (
        <ListingCard key={l.id} listing={l} />
      ))}
    </div>
  );
}
