import { formResult, signedIn } from "@/lib/mobile-api";
import { acceptOfferFor } from "@/lib/trip-request-service";

type Context = { params: Promise<{ id: string }> };

// Accepting an offer books it at once, as on the website.
export const POST = signedIn(async (user, _request, { params }: Context) => formResult(await acceptOfferFor(user, (await params).id)));
