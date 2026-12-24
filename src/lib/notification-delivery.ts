// How one notification's sends are recorded on its row.
export type Attempt = { channel: "WHATSAPP" | "EMAIL"; error?: string };

// SKIPPED when nothing could be sent, SENT when every send worked, PARTIAL when one
// of the two failed, FAILED when all failed. deliveryChannel lists what was tried.
export function deliveryResult(attempts: Attempt[]) {
  if (attempts.length === 0) return { deliveryStatus: "SKIPPED", deliveryChannel: null, deliveryError: null };
  const failed = attempts.filter((a) => a.error);
  const deliveryStatus = failed.length === 0 ? "SENT" : failed.length === attempts.length ? "FAILED" : "PARTIAL";
  const deliveryError = failed.length ? failed.map((a) => `${a.channel}: ${a.error}`).join("; ").slice(0, 400) : null;
  return { deliveryStatus, deliveryChannel: attempts.map((a) => a.channel).join(","), deliveryError };
}
