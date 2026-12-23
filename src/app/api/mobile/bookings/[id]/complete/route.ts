import { confirmCompletedFor } from "@/lib/booking-done-service";
import { formResult, signedIn } from "@/lib/mobile-api";

type Context = { params: Promise<{ id: string }> };

// The traveller confirms their trip was completed.
export const POST = signedIn(async (user, _request, { params }: Context) =>
  formResult(await confirmCompletedFor({ id: user.id, name: user.name }, (await params).id)),
);
