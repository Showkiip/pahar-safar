import { formResult, readForm, signedIn } from "@/lib/mobile-api";
import { answerQuestionFor } from "@/lib/trip-request-service";

type Context = { params: Promise<{ id: string }> };

export const POST = signedIn(async (user, request, { params }: Context) =>
  formResult(await answerQuestionFor(user, (await params).id, await readForm(request))),
);
