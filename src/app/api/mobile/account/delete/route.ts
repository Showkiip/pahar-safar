import { CONFIRM_WORD } from "@/lib/account-deletion";
import { deleteAccount, deletionBlockerFor } from "@/lib/account-deletion-service";
import { fail, ok, readForm, signedIn } from "@/lib/mobile-api";
import { t } from "@/lib/strings";

// What the app shows before deleting: what goes, what stays, and anything in the way.
export const GET = signedIn(async (user) => {
  const d = t.account.deletion;
  return ok({ blocker: await deletionBlockerFor(user.id), confirmWord: CONFIRM_WORD, intro: d.intro, removed: d.removed, kept: d.kept });
});

// Deletes the account. Every session ends, this app's too, so the app signs out after.
export const POST = signedIn(async (user, request) => {
  const fd = await readForm(request);
  const result = await deleteAccount(user.id, String(fd.get("password") ?? ""), String(fd.get("confirm") ?? ""));
  if (!result.done) return fail(400, result.error ?? Object.values(result.fieldErrors ?? {})[0] ?? "", result.fieldErrors);
  return ok({ ok: true });
});
