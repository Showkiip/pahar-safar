"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { requireUser } from "@/lib/session";
import { t } from "@/lib/strings";

export async function savePreferences(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/notifications");
  await prisma.user.update({ where: { id: user.id }, data: { notifyExternal: fd.get("notifyExternal") === "on" } });
  revalidatePath("/notifications");
  revalidatePath("/account/settings");
  return { notice: t.notifications.saved };
}
