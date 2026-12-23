import { reviewFor } from "@/lib/booking-done-service";
import { formResult, readForm, signedIn } from "@/lib/mobile-api";

type Context = { params: Promise<{ id: string }> };

// The traveller rates a completed trip: { rating: 1-5, text }.
export const POST = signedIn(async (user, request, { params }: Context) =>
  formResult(await reviewFor({ id: user.id, name: user.name }, (await params).id, await readForm(request))),
);
