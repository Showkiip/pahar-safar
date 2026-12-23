"use server";

import { revalidatePath } from "next/cache";
import { notify } from "@/lib/notifications";
import type { FormState } from "@/lib/form";
import { isStaff } from "@/lib/permissions";
import { clientIp } from "@/lib/rate-limit";
import { requirePermission, requireUser, TWO_FACTOR_PATH } from "@/lib/session";
import { t } from "@/lib/strings";
import { confirmSetup, replaceBackupCodes, resetTwoFactor, type CodeCheck } from "@/lib/two-factor-service";
import { prisma } from "@/lib/db";

const e = t.auth.errors;
const codeError = (check: CodeCheck): FormState => ({ fieldErrors: { code: check === "tooMany" ? e.tooManyCodes : e.badCode } });

// The staff member's own role, also while two-step sign-in is still pending.
function realRole(user: Awaited<ReturnType<typeof requireUser>>) {
  return user.staffRole ?? user.role;
}

// Turns it on with the first code. Signs out everywhere, and shows the backup codes once.
export async function confirmTwoFactorAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser(TWO_FACTOR_PATH);
  if (!isStaff(realRole(user))) return { error: t.twoFactor.resetNotStaff };
  const result = await confirmSetup(user.id, String(fd.get("code") ?? ""), await clientIp());
  if ("error" in result) return codeError(result.error);
  return { codes: result.codes };
}

export async function newBackupCodesAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser(TWO_FACTOR_PATH);
  if (!isStaff(user.role) || user.twoFactorPending) return { error: t.twoFactor.resetNotStaff };
  const result = await replaceBackupCodes(user.id, String(fd.get("code") ?? ""), await clientIp());
  if ("error" in result) return codeError(result.error);
  return { codes: result.codes };
}

// For a staff member who lost their phone and backup codes. Admins only.
export async function resetTwoFactorAction(userId: string): Promise<FormState> {
  const me = await requirePermission("users.manageRoles", "/admin/users");
  if (me.id === userId) return { error: t.admin.userAdmin.notYourself };
  const target = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!target) return { error: t.admin.stale };
  if (!isStaff(target.role)) return { error: t.twoFactor.resetNotStaff };
  await resetTwoFactor(userId);
  await notify(userId, "twoFactorReset", {}, TWO_FACTOR_PATH);
  revalidatePath(`/admin/users/${userId}`);
  return { notice: t.twoFactor.resetDone };
}
