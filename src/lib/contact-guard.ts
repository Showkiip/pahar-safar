import type { ContactPlace } from "@prisma/client";
import { contactExcerpt, findContact, type ContactFound } from "./contact-detection";
import { prisma } from "./db";
import { rateLimit } from "./rate-limit";
import { t } from "./strings";

// Blocks contact details in text written before a booking exists, and logs each blocked
// attempt so staff can see it on the person's page. The rule itself is in
// contact-detection.ts.

// Enough to show a habit, without letting one person fill the table.
const LOGS_PER_HOUR = 60;

// Checks each field that has no error yet. A field with contact details gets the one
// "shared after booking" message. One attempt is logged per form, for the first field
// found. Returns true when something was blocked.
export async function blockContacts(
  userId: string,
  place: ContactPlace,
  fields: Record<string, string | null | undefined>,
  errors: Record<string, string>,
): Promise<boolean> {
  let first: (ContactFound & { text: string }) | null = null;
  for (const [key, text] of Object.entries(fields)) {
    if (!text || errors[key]) continue;
    const hit = findContact(text);
    if (!hit) continue;
    errors[key] = t.contact.blocked;
    first ??= { ...hit, text };
  }
  if (!first) return false;
  await logContactBlock(userId, place, first, first.text);
  return true;
}

export async function logContactBlock(userId: string, place: ContactPlace, hit: ContactFound, text: string) {
  try {
    if (!(await rateLimit(`contact-log:${userId}`, LOGS_PER_HOUR, 3600))) return;
    await prisma.contactBlock.create({
      data: { userId, place, kind: hit.kind, found: hit.found.slice(0, 120), excerpt: contactExcerpt(text, hit.found) },
    });
  } catch (error) {
    // The person still gets the message; a failed log must not break their form.
    console.error("Could not log a blocked contact detail", error);
  }
}
