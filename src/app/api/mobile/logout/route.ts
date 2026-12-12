import { ok } from "@/lib/mobile-api";
import { endMobileSession } from "@/lib/mobile-session";

export async function POST(request: Request) {
  await endMobileSession(request);
  return ok({ ok: true });
}
