import { fail, ok, signedIn, touristRequest, vendorRequest } from "@/lib/mobile-api";
import { t } from "@/lib/strings";

type Context = { params: Promise<{ id: string }> };

export const GET = signedIn(async (user, _request, { params }: Context) => {
  const { id } = await params;
  const view = (await touristRequest(user, id)) ?? (await vendorRequest(user, id));
  return view ? ok(view) : fail(404, t.mobile.notFound);
});
