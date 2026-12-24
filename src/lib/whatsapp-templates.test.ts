import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { deliveryResult } from "./notification-delivery";
import { t } from "./strings";
import {
  EMAIL_SUBJECTS,
  EMPTY_PARAM,
  PARAM_MAX,
  SAMPLE_VALUES,
  WHATSAPP_TEMPLATES,
  cleanParam,
  cleanReason,
  paramMax,
  emailSubject,
  fillTemplate,
  templateName,
  templateParams,
  templatesDoc,
  whatsappLanguage,
  type NotificationType,
} from "./whatsapp-templates";

const types = Object.keys(t.notifications.messages) as NotificationType[];
const numbers = (body: string) => [...body.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1]));

test("every event has an email subject and a WhatsApp template", () => {
  assert.deepEqual(Object.keys(WHATSAPP_TEMPLATES).sort(), [...types].sort());
  assert.deepEqual(Object.keys(EMAIL_SUBJECTS).sort(), [...types].sort());
});

test("template names are unique and follow Meta's rules", () => {
  const names = types.map(templateName);
  assert.equal(new Set(names).size, names.length);
  for (const name of names) assert.match(name, /^pahar_[a-z0-9_]{1,500}$/);
  assert.equal(templateName("bookingRequested"), "pahar_booking_requested");
  assert.equal(templateName("tripRequestClosedByAdmin"), "pahar_trip_request_closed_by_admin");
});

for (const type of types) {
  test(`${type}: both bodies meet Meta's rules`, () => {
    const template = WHATSAPP_TEMPLATES[type];
    assert.ok(template.vars.includes("link"), "every message links to the page");
    assert.equal(new Set(template.vars).size, template.vars.length, "no value is used twice");
    for (const body of [template.en, template.ur]) {
      // Numbered 1, 2, 3… in order, each once, one per value.
      assert.deepEqual(numbers(body), template.vars.map((_, i) => i + 1), body);
      assert.doesNotMatch(body, /^\s*\{\{/, "may not start with a variable");
      assert.doesNotMatch(body, /\}\}\s*$/, "may not end with a variable");
      assert.doesNotMatch(body, /\}\}\s*\{\{/, "variables may not sit side by side");
      assert.doesNotMatch(body, /[\n\t]| {5}/);
      // Meta refuses a body with too few words for its variables.
      const words = body.replace(/\{\{\d+\}\}/g, " ").split(/\s+/).filter((w) => /\p{L}/u.test(w));
      assert.ok(words.length >= 2 * template.vars.length + 1, `too few words: ${body}`);
      // Full sample message under the 1024 limit, with every value at its longest.
      const longest = fillTemplate(body, template.vars.map((key) => "x".repeat(paramMax(key))));
      assert.ok(longest.length <= 1024, `${type} can run past 1024 characters`);
    }
  });

  test(`${type}: the email subject reads well with sample values`, () => {
    const subject = emailSubject(type, SAMPLE_VALUES);
    assert.ok(subject.length > 10 && subject.length <= 90, subject);
    assert.doesNotMatch(subject, /undefined|\$\{/);
  });
}

test("subjects differ between events that are told apart", () => {
  const subjects = types.map((type) => emailSubject(type, SAMPLE_VALUES));
  assert.equal(new Set(subjects).size, subjects.length);
});

test("an email subject is always one line", () => {
  const subject = emailSubject("bookingRequested", { listing: "Hut\r\nBcc: someone@example.com" });
  assert.doesNotMatch(subject, /[\r\n]/);
});

test("values are cleaned for WhatsApp", () => {
  assert.equal(cleanParam("  Stone\n\nhouse\t in  Hunza "), "Stone house in Hunza");
  assert.equal(cleanParam(""), EMPTY_PARAM);
  assert.equal(cleanParam(undefined), EMPTY_PARAM);
  assert.equal(cleanParam("   "), EMPTY_PARAM);
  const long = cleanParam("a".repeat(500));
  assert.equal(Array.from(long).length, PARAM_MAX);
  assert.ok(long.endsWith("…"));
  // Never cuts an emoji in half.
  const emoji = cleanParam("🏔".repeat(300));
  assert.ok(Array.from(emoji).every((c) => c === "🏔" || c === "…"));
});

test("a reason loses its last full stop and may be longer", () => {
  assert.equal(cleanReason("The photos do not match the rooms."), "The photos do not match the rooms");
  assert.equal(cleanReason("Spam..."), "Spam");
  assert.equal(cleanReason(""), EMPTY_PARAM);
  assert.equal(Array.from(cleanReason("a".repeat(500))).length, paramMax("reason"));
  assert.deepEqual(templateParams("listingRejected", { listing: "Hut", reason: "Blurry photos." }, "https://x.test"), [
    "Hut",
    "Blurry photos",
    "https://x.test",
  ]);
});

test("no message invites the person to do something new (keeps Meta's Utility category)", () => {
  for (const type of types) {
    const { en } = WHATSAPP_TEMPLATES[type];
    assert.doesNotMatch(en, /\b(share it|find (other|new)|post a new|send your offer|before it closes|good news|to help other)\b/i, en);
  }
});

test("offerNotChosen does not claim another offer was chosen", () => {
  // Also sent when the traveller or staff close the request without choosing.
  assert.doesNotMatch(WHATSAPP_TEMPLATES.offerNotChosen.en, /another offer/i);
  assert.doesNotMatch(emailSubject("offerNotChosen", SAMPLE_VALUES), /another offer/i);
});

test("values follow the template's order", () => {
  assert.deepEqual(templateParams("bookingRequested", { name: "Ayesha", listing: "Hut" }, "https://x.test/vendor/bookings"), [
    "Ayesha",
    "Hut",
    "https://x.test/vendor/bookings",
  ]);
  assert.deepEqual(templateParams("disputeResolvedCompleted", { listing: "Hut" }, "https://x.test"), ["Hut", EMPTY_PARAM, "https://x.test"]);
});

test("the WhatsApp language is English unless set to Urdu", () => {
  assert.equal(whatsappLanguage(undefined), "en");
  assert.equal(whatsappLanguage(""), "en");
  assert.equal(whatsappLanguage("fr"), "en");
  assert.equal(whatsappLanguage(" UR "), "ur");
});

test("delivery results are recorded per channel", () => {
  assert.deepEqual(deliveryResult([]), { deliveryStatus: "SKIPPED", deliveryChannel: null, deliveryError: null });
  assert.deepEqual(deliveryResult([{ channel: "WHATSAPP" }, { channel: "EMAIL" }]), {
    deliveryStatus: "SENT",
    deliveryChannel: "WHATSAPP,EMAIL",
    deliveryError: null,
  });
  assert.deepEqual(deliveryResult([{ channel: "WHATSAPP", error: "WhatsApp returned 400" }, { channel: "EMAIL" }]), {
    deliveryStatus: "PARTIAL",
    deliveryChannel: "WHATSAPP,EMAIL",
    deliveryError: "WHATSAPP: WhatsApp returned 400",
  });
  assert.equal(deliveryResult([{ channel: "EMAIL", error: "timeout" }]).deliveryStatus, "FAILED");
});

test("docs/whatsapp-templates.md matches the code (run npm run templates:doc)", () => {
  const file = readFileSync(new URL("../../docs/whatsapp-templates.md", import.meta.url), "utf8");
  assert.equal(file, templatesDoc());
  for (const type of types) assert.ok(file.includes(`### ${templateName(type)}\n`));
});
