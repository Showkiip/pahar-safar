import { markDoneFor } from "@/lib/booking-done-service";
import { fail, formResult, signedIn } from "@/lib/mobile-api";
import { t } from "@/lib/strings";

type Context = { params: Promise<{ id: string }> };

// The vendor says the trip is done; the traveller is asked to confirm.
export const POST = signedIn(async (user, _request, { params }: Context) => {
  if (user.role !== "VENDOR" || !user.vendor) return fail(403, t.mobile.vendorOnly);
  return formResult(await markDoneFor(user.vendor.id, (await params).id));
});
