import { fail, formResult, readForm, signedIn } from "@/lib/mobile-api";
import { t } from "@/lib/strings";
import { askQuestionFor } from "@/lib/trip-request-service";

type Context = { params: Promise<{ id: string }> };

export const POST = signedIn(async (user, request, { params }: Context) => {
  if (user.role !== "VENDOR" || !user.vendor) return fail(403, t.mobile.vendorOnly);
  return formResult(await askQuestionFor(user.vendor, (await params).id, await readForm(request)));
});
