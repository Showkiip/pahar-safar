"use server";

import type { ReportTarget } from "@prisma/client";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/lib/form";
import { sendReportFor } from "@/lib/report-service";
import { requireUser } from "@/lib/session";

// A signed-in person reports a listing or a vendor profile, from the listing page.
export async function sendReport(target: ReportTarget, id: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/");
  const result = await sendReportFor({ id: user.id, name: user.name }, target, id, fd);
  if (!result.error && !result.fieldErrors) revalidatePath("/admin", "layout");
  return result;
}
