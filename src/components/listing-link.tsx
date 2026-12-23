import type { ListingStatus } from "@prisma/client";
import Link from "next/link";
import type { ReactNode } from "react";

// A link to a listing's public page. Custom-trip listings (offers sent without a
// listing) have no public page, so they show as plain text instead.
export function ListingLink({
  listing,
  className,
  hash = "",
  children,
}: {
  listing: { slug: string; status: ListingStatus };
  className?: string;
  hash?: string;
  children: ReactNode;
}) {
  if (listing.status === "CUSTOM") return <span className={className}>{children}</span>;
  return (
    <Link href={`/listing/${listing.slug}${hash}`} className={className}>
      {children}
    </Link>
  );
}
