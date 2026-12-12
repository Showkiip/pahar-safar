import { formResult, signedIn } from "@/lib/mobile-api";
import { closeRequestFor } from "@/lib/trip-request-service";

type Context = { params: Promise<{ id: string }> };

export const POST = signedIn(async (user, _request, { params }: Context) => formResult(await closeRequestFor(user, (await params).id)));
