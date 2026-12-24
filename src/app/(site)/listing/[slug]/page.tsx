import type { PackageTier } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { createBooking } from "@/actions/booking";
import { BookingPanel } from "@/components/booking-panel";
import { JsonLd } from "@/components/json-ld";
import { KycNotice } from "@/components/kyc-notice";
import { LevelBadge, Rating } from "@/components/listing-card";
import { ListingGallery } from "@/components/listing-gallery";
import { ReportButtons } from "@/components/report-buttons";
import { RichText, plainText } from "@/components/rich-text";
import { pageClass } from "@/components/ui";
import { providerLabel } from "@/lib/accounts";
import { configFor, displayField, isActiveCategory, peopleLimit, type FieldValues } from "@/lib/categories";
import { prisma } from "@/lib/db";
import { durationLabel, formatDate, todayInPakistan } from "@/lib/format";
import { asExtras, asFaqs, asListingFiles, asRequirements } from "@/lib/listing-content";
import { can } from "@/lib/permissions";
import { onSameTeam } from "@/lib/report-service";
import { recordClick } from "@/lib/stats";
import { absoluteUrl } from "@/lib/seo";
import { getCurrentUser } from "@/lib/session";
import { t } from "@/lib/strings";

const TIER_ORDER: PackageTier[] = ["BASIC", "STANDARD", "PREMIUM"];

const getListing = cache((slug: string) =>
  prisma.listing.findUnique({
    where: { slug },
    include: {
      vendor: true,
      category: true,
      location: true,
      packages: { where: { active: true } },
      reviews: { where: { hidden: false }, orderBy: { createdAt: "desc" }, take: 30, include: { author: { select: { name: true } } } },
    },
  }),
);

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const listing = await getListing(slug);
  if (!listing) return {};
  const description = plainText(listing.description ?? listing.title).slice(0, 155);
  return {
    title: listing.title,
    description,
    alternates: { canonical: `/listing/${listing.slug}` },
    robots: listing.status === "LIVE" ? undefined : { index: false, follow: false },
    openGraph: { title: listing.title, description, images: listing.photos.slice(0, 1) },
  };
}

export default async function ListingPage({ params }: Props) {
  const { slug } = await params;
  const listing = await getListing(slug);
  if (!listing || !isActiveCategory(listing.category.key)) notFound();

  const user = await getCurrentUser();
  const isOwner = Boolean(user?.vendor && user.vendor.id === listing.vendorId);
  const isLive = listing.status === "LIVE";
  const staff = can(user?.role, "listings.review");
  if (!isLive && !isOwner && !staff) notFound();
  if (isLive && !isOwner && !staff) await recordClick(listing.id);

  const config = configFor(listing.category.key);
  const attributes = listing.attributes as FieldValues;
  const url = `/listing/${listing.slug}`;
  const l = t.listing;

  const packages = [...listing.packages]
    .sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier))
    .map((p) => ({
      id: p.id,
      tier: p.tier,
      name: p.name,
      price: p.price,
      details: p.details,
      maxPeople: peopleLimit(p.fields as FieldValues, attributes),
      rows: config.packageFields.flatMap((def) => {
        const value = displayField(def, (p.fields as FieldValues)[def.name]);
        return value ? [{ label: t.fields[def.name], value }] : [];
      }),
    }));

  const facts = config.attributeFields.flatMap((def) => {
    const value = displayField(def, attributes[def.name]);
    return value ? [{ label: t.fields[def.name], value }] : [];
  });

  const faqs = asFaqs(listing.faqs);

  // Team links show only when both sides are approved and the link is confirmed.
  const vendor = listing.vendor;
  const links = await prisma.membership.findMany({
    where:
      vendor.kind === "COMPANY"
        ? { companyId: vendor.id, status: "ACTIVE", member: { verificationStatus: "APPROVED" } }
        : { memberId: vendor.id, status: "ACTIVE", company: { verificationStatus: "APPROVED" } },
    orderBy: { createdAt: "asc" },
    take: 12,
    select: { id: true, role: true, member: { select: { displayName: true } }, company: { select: { displayName: true } } },
  });

  // Team members cannot report each other, so they do not see the buttons.
  const sameTeam = Boolean(user?.vendor && !isOwner && (await onSameTeam(user.id, listing.vendorId)));

  const mode = !isLive ? "notLive" : isOwner ? "own" : user ? "book" : "login";
  const offerPrices = packages.map((p) => p.price);

  const schema = {
    "@context": "https://schema.org",
    "@type": listing.category.key === "STAY" ? "LodgingBusiness" : "Product",
    name: listing.title,
    description: listing.description ? plainText(listing.description) : undefined,
    url: absoluteUrl(url),
    image: listing.photos.map((p) => absoluteUrl(p)),
    ...(listing.category.key === "STAY"
      ? {
          address: { "@type": "PostalAddress", addressLocality: listing.location.name, addressCountry: "PK" },
          priceRange: offerPrices.length ? `PKR ${Math.min(...offerPrices)}-${Math.max(...offerPrices)}` : undefined,
        }
      : {
          brand: { "@type": "Brand", name: listing.vendor.displayName },
          ...(offerPrices.length && {
            offers: {
              "@type": "AggregateOffer",
              priceCurrency: "PKR",
              lowPrice: Math.min(...offerPrices),
              highPrice: Math.max(...offerPrices),
              offerCount: offerPrices.length,
            },
          }),
        }),
    ...(listing.reviewCount > 0 && {
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: listing.ratingAvg.toFixed(1),
        reviewCount: listing.reviewCount,
      },
      review: listing.reviews.slice(0, 5).map((r) => ({
        "@type": "Review",
        reviewRating: { "@type": "Rating", ratingValue: r.rating },
        author: { "@type": "Person", name: r.author.name.split(" ")[0] },
        reviewBody: r.text,
        datePublished: r.createdAt.toISOString().slice(0, 10),
      })),
    }),
  };

  return (
    <div className={`${pageClass} py-6`}>
      {isLive && <JsonLd data={schema} />}
      {!isLive && (
        <p className="mb-4 rounded-md bg-accent-soft px-3 py-2 text-sm text-accent-dark">{l.previewNotice}</p>
      )}

      <div className="lg:grid lg:grid-cols-3 lg:grid-rows-[auto_1fr] lg:gap-x-10">
        <div className="lg:col-span-2">
          <h1 className="text-2xl font-bold leading-snug md:text-3xl">{listing.title}</h1>
          <div className="mt-4 flex items-center gap-3">
            <span aria-hidden="true" className="flex h-14 w-14 flex-none items-center justify-center rounded-full bg-accent-soft text-xl font-semibold text-accent-dark">
              {listing.vendor.displayName[0]}
            </span>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{listing.vendor.displayName}</span>
                <LevelBadge level={listing.vendor.level} />
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm">
                <Rating value={listing.ratingAvg} count={listing.reviewCount} />
                <Link href={`/${listing.location.path}`} className="text-muted hover:underline">
                  {listing.location.name}
                </Link>
              </p>
            </div>
          </div>

          <div className="mt-5">
            <ListingGallery photos={listing.photos} title={listing.title} />
          </div>
        </div>

        <aside className="mt-6 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:mt-0">
          <div className="space-y-3 lg:sticky lg:top-4">
            {mode === "book" && <KycNotice user={user} />}
            <BookingPanel
              packages={packages}
              categoryKey={listing.category.key as "STAY" | "TRANSPORT" | "GUIDE"}
              mode={mode}
              loginHref={`/login?callbackUrl=${encodeURIComponent(url)}`}
              action={createBooking.bind(null, listing.id)}
              defaultPhone={user?.phone ?? ""}
              today={todayInPakistan()}
              questions={asRequirements(listing.requirements)}
              extras={asExtras(listing.extras).map((e) => ({ ...e, name: e.label ?? t.extras[e.key as keyof typeof t.extras] ?? e.key }))}
            />
          </div>
        </aside>

        <div className="lg:col-span-2">

          <section className="mt-8">
            <h2 className="text-lg font-semibold">{l.about}</h2>
            {listing.description && <div className="mt-2"><RichText text={listing.description} /></div>}
          </section>

          {asListingFiles(listing.files).length > 0 && (
            <section className="mt-8">
              <h2 className="text-lg font-semibold">{l.files}</h2>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {asListingFiles(listing.files).map((file) => (
                  <li key={file.url}>
                    <a
                      href={file.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm hover:border-accent"
                    >
                      <span className="rounded bg-red-50 px-1.5 py-0.5 text-[11px] font-bold text-red-600">PDF</span>
                      <span className="min-w-0 flex-1 truncate font-medium">{file.name}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {facts.length > 0 && (
            <section className="mt-8">
              <h2 className="text-lg font-semibold">{l.details}</h2>
              <dl className="mt-2 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
                {facts.map((f) => (
                  <div key={f.label}>
                    <dt className="text-muted">{f.label}</dt>
                    <dd>{f.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <section className="mt-8 grid gap-6 text-sm sm:grid-cols-2">
            <div>
              <h2 className="text-lg font-semibold">{l.languages}</h2>
              <p className="mt-2">{listing.languages.join(", ")}</p>
            </div>
            {listing.cancellationPolicy && (
              <div>
                <h2 className="text-lg font-semibold">{l.cancellation}</h2>
                <p className="mt-2">{t.options[listing.cancellationPolicy as keyof typeof t.options]}</p>
              </div>
            )}
          </section>

          <section className="mt-8">
            <h2 className="text-lg font-semibold">{l.aboutVendor}</h2>
            <p className="mt-2 text-sm font-semibold">{listing.vendor.displayName}</p>
            <p className="text-sm text-muted">
              {providerLabel(vendor.kind, vendor.providerType)}
              {vendor.verificationStatus === "APPROVED" && ` · ${t.accounts.idVerified}`}
            </p>
            {links.length > 0 && (
              <p className="mt-1 text-sm">
                <span className="text-muted">{vendor.kind === "COMPANY" ? t.accounts.team(links.length) : t.accounts.worksWith}: </span>
                {links
                  .map((link) =>
                    vendor.kind === "COMPANY" ? `${link.member.displayName} (${t.accounts.memberRoles[link.role]})` : link.company.displayName,
                  )
                  .join(", ")}
              </p>
            )}
            {listing.vendor.avgResponseMins !== null && (
              <p className="text-sm text-muted">{l.respondsIn(durationLabel(listing.vendor.avgResponseMins))}</p>
            )}
            <p className={`text-sm ${listing.vendor.recentCancellations ? "text-amber-700" : "text-muted"}`}>
              {listing.vendor.recentCancellations
                ? t.standing.publicSome(listing.vendor.recentCancellations)
                : t.standing.publicNone}
            </p>
            <ReportButtons listingId={listing.id} vendorId={listing.vendorId} signedIn={!!user} hidden={isOwner || staff || sameTeam} returnTo={url} />
          </section>

          {faqs.length > 0 && (
            <section className="mt-8">
              <h2 className="text-lg font-semibold">{l.faq}</h2>
              <div className="mt-2 divide-y divide-line">
                {faqs.map((faq) => (
                  <details key={faq.question} className="py-3">
                    <summary className="text-sm font-semibold">{faq.question}</summary>
                    <p className="mt-2 whitespace-pre-line text-sm leading-6">{faq.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          <section className="mt-8">
            <h2 className="text-lg font-semibold">
              {l.reviews} {listing.reviewCount > 0 && <span className="font-normal text-muted">({listing.reviewCount})</span>}
            </h2>
            {listing.reviews.length === 0 && <p className="mt-2 text-sm text-muted">{l.noReviews}</p>}
            <ul className="mt-3 divide-y divide-line">
              {listing.reviews.map((r) => (
                <li key={r.id} className="py-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold">{r.author.name.split(" ")[0]}</span>
                    <span className="text-muted">{formatDate(r.createdAt)}</span>
                  </div>
                  <p className="text-sm">
                    <span aria-hidden="true">★ </span>
                    <span className="font-semibold">{r.rating}</span>
                  </p>
                  <p className="mt-1 text-sm leading-6">{r.text}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
