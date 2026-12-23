import { reportProblemFor } from "@/lib/dispute-service";
import { formResult, readForm, signedIn } from "@/lib/mobile-api";

type Context = { params: Promise<{ id: string }> };

// The traveller reports a problem with a trip the vendor marked done: { reason }.
export const POST = signedIn(async (user, request, { params }: Context) =>
  formResult(await reportProblemFor({ id: user.id, name: user.name }, (await params).id, await readForm(request))),
);
