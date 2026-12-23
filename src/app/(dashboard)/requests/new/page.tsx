import type { Metadata } from "next";
import { PageBody, PageHeader } from "@/components/dashboard-ui";
import { TripRequestForm } from "@/components/trip-request-form";
import { KycNotice } from "@/components/kyc-notice";
import { prisma } from "@/lib/db";
import { todayInPakistan } from "@/lib/format";
import { getActiveCategories } from "@/lib/queries";
import { requireUser } from "@/lib/session";
import { t } from "@/lib/strings";
import { Callout } from "@/components/admin-ui";
import { requestBlockMessage, requestCounts } from "@/lib/trip-request-service";
import { requestBlock } from "@/lib/trip-requests";

export const metadata: Metadata = { title: t.requests.newTitle, robots: { index: false } };

function addDay(date: string) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

export default async function NewTripRequestPage() {
  const user = await requireUser("/requests/new");
  const [categories, cities, counts] = await Promise.all([
    getActiveCategories(),
    prisma.location.findMany({ where: { type: "CITY" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    requestCounts(user.id, new Date()),
  ]);
  // Said before the form, so nobody fills it in only to be told they cannot post.
  const blocked = requestBlock(counts, user.kyc?.status);
  const r = t.requests;
  const tomorrow = addDay(todayInPakistan());

  return (
    <PageBody width="max-w-3xl">
      <PageHeader back={{ href: "/requests", label: r.backToList }} title={r.newTitle} description={r.newIntro} />
      <div className="mb-5 empty:hidden">
        <KycNotice user={user} />
      </div>
      {blocked && (
        <div className="mb-5">
          <Callout tone="amber">{requestBlockMessage(blocked)}</Callout>
        </div>
      )}

      <TripRequestForm
        categories={categories.map((c) => ({ id: c.id, name: t.categories[c.key].name }))}
        cities={cities}
        phone={user.phone ?? ""}
        tomorrow={tomorrow}
      />
    </PageBody>
  );
}
