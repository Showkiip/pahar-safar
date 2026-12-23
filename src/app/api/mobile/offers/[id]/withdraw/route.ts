import { fail, formResult, signedIn } from "@/lib/mobile-api";
import { t } from "@/lib/strings";
import { withdrawOfferFor } from "@/lib/trip-request-service";

type Context = { params: Promise<{ id: string }> };

export const POST = signedIn(async (user, _request, { params }: Context) => {
  if (user.role !== "VENDOR" || !user.vendor) return fail(403, t.mobile.vendorOnly);
  return formResult(await withdrawOfferFor(user.vendor, (await params).id));
});
