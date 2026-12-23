import { fail, formResult, ok, readForm, requestList, signedIn } from "@/lib/mobile-api";
import { t } from "@/lib/strings";
import { createRequestFor } from "@/lib/trip-request-service";

// A tourist's own requests, or for a vendor the open requests they can answer and
// the ones they already made an offer on.
export const GET = signedIn(async (user) => ok(await requestList(user)));

export const POST = signedIn(async (user, request) => {
  if (user.role === "VENDOR") return fail(403, t.mobile.vendorOnly);
  const result = await createRequestFor(user, await readForm(request));
  return formResult(result, { id: result.id });
});
