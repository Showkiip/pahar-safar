import { openConversation, requestChatRef } from "@/lib/chat";
import { fail, ok, signedIn } from "@/lib/mobile-api";
import { t } from "@/lib/strings";

// Opens (or starts) the chat about a trip request. A vendor sends { requestId }; a
// traveller sends { requestId, vendorId } for the vendor to write to.
export const POST = signedIn(async (user, request) => {
  const body = (await request.json().catch(() => null)) as { requestId?: unknown; vendorId?: unknown } | null;
  const requestId = typeof body?.requestId === "string" ? body.requestId : "";
  const vendorId = user.role === "VENDOR" && user.vendor ? user.vendor.id : typeof body?.vendorId === "string" ? body.vendorId : "";
  if (!requestId || !vendorId) return fail(400, t.chat.notAllowed);
  const id = await openConversation(user.id, "REQUEST", requestChatRef(requestId, vendorId));
  if (!id) return fail(403, t.chat.notAllowed);
  return ok({ id });
});
