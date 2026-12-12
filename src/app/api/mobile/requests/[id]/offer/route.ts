import { fail, formResult, readForm, signedIn } from "@/lib/mobile-api";
import { t } from "@/lib/strings";
import { sendOfferFor } from "@/lib/trip-request-service";

type Context = { params: Promise<{ id: string }> };

// Sends or updates this vendor's offer: price, note, and a day-by-day plan for tours.
export const POST = signedIn(async (user, request, { params }: Context) => {
  if (user.role !== "VENDOR" || !user.vendor) return fail(403, t.mobile.vendorOnly);
  return formResult(await sendOfferFor(user.vendor, (await params).id, await readForm(request)));
});
