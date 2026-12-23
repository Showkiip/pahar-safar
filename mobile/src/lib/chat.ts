import { router } from "expo-router";

// Opens the private chat about a trip request: a vendor's own, or, for a traveller,
// the one with this vendor. Throws ApiError when it is not allowed.
export async function openRequestChat(
  call: <T>(path: string, body?: unknown) => Promise<T>,
  requestId: string,
  vendorId?: string,
) {
  const { id } = await call<{ id: string }>("/chats/start", { requestId, ...(vendorId ? { vendorId } : {}) });
  router.push({ pathname: "/chat/[id]", params: { id } });
}

// "14:05" today, "Yesterday", or "12 Jan".
export function chatTime(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { day: "numeric", month: "short" });
}
