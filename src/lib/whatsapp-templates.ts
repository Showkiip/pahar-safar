// One email subject and one WhatsApp template per notification event.
//
// WhatsApp messages that Pahar Safar starts must use a template Meta has approved. Each
// event has its own template, in English and in Roman Urdu, with numbered variables
// {{1}}, {{2}}… filled from the notification's details in the order of `vars`. The texts
// to submit to Meta are in docs/whatsapp-templates.md, made from this file with
// `npm run templates:doc` (a test fails if that file is out of date).
//
// Meta's rules, checked by the tests: a body may not start or end with a variable, the
// variables are numbered 1, 2, 3… in the order they appear, and the body is at most 1024
// characters. Changing a body after approval means submitting it again.
import { t, type NotificationParams } from "./strings";

export type NotificationType = keyof typeof t.notifications.messages;
export type TemplateVar = keyof NotificationParams | "link";
export type WhatsAppTemplate = { vars: TemplateVar[]; en: string; ur: string };

export const TEMPLATE_PREFIX = "pahar_";

// pahar_booking_requested for bookingRequested.
export function templateName(type: NotificationType) {
  return TEMPLATE_PREFIX + type.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
}

const q = (s?: string) => `"${s ?? ""}"`;

// The subject of the email for each event: short, and says what happened.
export const EMAIL_SUBJECTS: Record<NotificationType, (p: NotificationParams) => string> = {
  bookingRequested: (p) => `New booking request for ${q(p.listing)}`,
  bookingAccepted: (p) => `Booking accepted: ${q(p.listing)}`,
  bookingDeclined: (p) => `Booking request declined: ${q(p.listing)}`,
  bookingCancelledByVendor: (p) => `Your booking for ${q(p.listing)} was cancelled`,
  bookingCancelledByTourist: (p) => `Booking cancelled by the traveller: ${q(p.listing)}`,
  bookingCompleted: (p) => `Trip complete: please review ${q(p.listing)}`,
  bookingDoneByVendor: (p) => `Please confirm your trip with ${q(p.listing)}`,
  bookingConfirmedByTourist: (p) => `Trip confirmed as completed: ${q(p.listing)}`,
  reviewReceived: (p) => `New ${p.rating}-star review on ${q(p.listing)}`,
  listingApproved: (p) => `Your listing is live: ${q(p.listing)}`,
  listingRejected: (p) => `Your listing needs changes: ${q(p.listing)}`,
  vendorApproved: () => "Your vendor account is verified",
  vendorRejected: () => "Your vendor account was not approved",
  approvalNeeded: (p) => `Listing waiting for approval: ${q(p.listing)}`,
  tripRequestNew: (p) => `New trip request: ${p.trip}`,
  offerReceived: (p) => `New offer of ${p.price} for your trip`,
  offerAccepted: (p) => `Your offer was accepted: ${p.trip}`,
  offerNotChosen: (p) => `Your offer was not chosen: ${p.trip}`,
  requestQuestion: (p) => `A vendor asked about your trip: ${p.trip}`,
  questionAnswered: (p) => `Your question was answered: ${p.trip}`,
  kycSubmitted: (p) => `Identity check to review: ${p.name}`,
  kycApproved: () => "Your identity check is approved",
  kycRejected: () => "Your identity check was not approved",
  teamInvite: (p) => `${p.name} wants to add you to their team`,
  teamRequest: (p) => `${p.name} asked to join your team`,
  teamAccepted: (p) => `${p.name} accepted your team request`,
  passwordChanged: () => "Your Pahar Safar password was changed",
  roleChanged: (p) => `Your account role is now ${p.name}`,
  bookingCancelledByAdmin: (p) => `Pahar Safar cancelled your booking for ${q(p.listing)}`,
  disputeReceived: (p) => `We received your report about ${q(p.listing)}`,
  disputeOpenedVendor: (p) => `A problem was reported on ${q(p.listing)}`,
  disputeNew: (p) => `Problem reported on ${q(p.listing)}`,
  reportReceived: (p) => `Thank you for your report about ${q(p.listing)}`,
  reportNew: (p) => `New report: ${q(p.listing)}`,
  reportResolved: (p) => `Update on your report about ${q(p.listing)}`,
  disputeResolvedCompleted: (p) => `Problem resolved, trip completed: ${q(p.listing)}`,
  disputeResolvedCancelled: (p) => `Problem resolved, trip cancelled: ${q(p.listing)}`,
  twoFactorReset: () => "Your two-step sign-in was reset",
  tripRequestClosedByAdmin: (p) => `Your trip request was closed: ${p.trip}`,
  accountSuspended: () => "Your Pahar Safar account is suspended",
  cancelWarning: () => "Warning about a cancelled booking",
  cancelFinalWarning: () => "Final warning about cancelled bookings",
  cancelRestricted: () => "Your account is restricted after cancellations",
  cancelUnderReview: () => "Your account is under review after cancellations",
  cancelReviewNeeded: (p) => `Account to review after cancellations: ${p.name}`,
  newMessage: (p) => `New message from ${p.name}`,
};

export const WHATSAPP_TEMPLATES: Record<NotificationType, WhatsAppTemplate> = {
  bookingRequested: {
    vars: ["name", "listing", "link"],
    en: 'New booking request from {{1}} for "{{2}}". Open {{3}} to accept or decline it.',
    ur: 'Nayi booking request: {{1}} ne "{{2}}" ke liye booking request bheji hai. Accept ya decline karne ke liye {{3}} kholein.',
  },
  bookingAccepted: {
    vars: ["listing", "link"],
    en: 'Your booking for "{{1}}" was accepted. See the details at {{2}} before you travel.',
    ur: 'Aap ki "{{1}}" ki booking accept ho gayi hai. Safar se pehle tafseel {{2}} par dekhein.',
  },
  bookingDeclined: {
    vars: ["listing", "link"],
    en: 'Your booking request for "{{1}}" was declined. See the details at {{2}} on Pahar Safar.',
    ur: 'Aap ki "{{1}}" ki booking request decline ho gayi hai. Tafseel {{2}} par dekhein.',
  },
  bookingCancelledByVendor: {
    vars: ["listing", "link"],
    en: 'The vendor cancelled your booking for "{{1}}". See the details at {{2}} on Pahar Safar.',
    ur: 'Vendor ne aap ki "{{1}}" ki booking cancel kar di hai. Tafseel {{2}} par dekhein.',
  },
  bookingCancelledByTourist: {
    vars: ["name", "listing", "link"],
    en: 'Booking cancelled: {{1}} cancelled their booking for "{{2}}". See the details at {{3}} on Pahar Safar.',
    ur: 'Booking cancel: {{1}} ne "{{2}}" ki booking cancel kar di hai. Tafseel {{3}} par dekhein.',
  },
  bookingCompleted: {
    vars: ["listing", "link"],
    en: 'Your trip with "{{1}}" is complete. You can leave a review at {{2}} on Pahar Safar.',
    ur: 'Aap ka "{{1}}" ke saath safar mukammal ho gaya. Aap {{2}} par review de sakte hain.',
  },
  bookingDoneByVendor: {
    vars: ["listing", "link"],
    en: 'Your trip with "{{1}}" was marked as done. Please confirm it at {{2}}, then leave a review.',
    ur: 'Aap ka "{{1}}" wala safar mukammal mark kiya gaya hai. {{2}} par confirm karein, phir review dein.',
  },
  bookingConfirmedByTourist: {
    vars: ["name", "listing", "link"],
    en: 'Trip completed: {{1}} confirmed the trip with "{{2}}" was completed. See the booking at {{3}} for details.',
    ur: 'Safar mukammal: {{1}} ne "{{2}}" ke saath safar mukammal hone ki tasdeeq kar di. Tafseel ke liye {{3}} dekhein.',
  },
  reviewReceived: {
    vars: ["name", "rating", "listing", "link"],
    en: 'New review: {{1}} gave {{2}} stars to "{{3}}". Read it at {{4}} on Pahar Safar.',
    ur: 'Naya review: {{1}} ne {{2}} star ke saath "{{3}}" par review diya hai. Parhne ke liye {{4}} kholein.',
  },
  listingApproved: {
    vars: ["listing", "link"],
    en: 'Your listing "{{1}}" was approved and is now live. See it at {{2}} on Pahar Safar.',
    ur: 'Aap ki listing "{{1}}" approve ho gayi hai aur ab live hai. Isay {{2}} par dekhein.',
  },
  listingRejected: {
    vars: ["listing", "reason", "link"],
    en: 'Your listing "{{1}}" needs changes before it can go live: {{2}}. Edit it at {{3}} and send it again.',
    ur: 'Aap ki listing "{{1}}" live hone se pehle kuch tabdeeliyon ki zaroorat hai: {{2}}. {{3}} par edit kar ke dobara bhejein.',
  },
  vendorApproved: {
    vars: ["link"],
    en: "Your vendor account on Pahar Safar has been verified. See your account at {{1}} on Pahar Safar.",
    ur: "Aap ka Pahar Safar vendor account verify ho gaya hai. Apna account {{1}} par dekhein.",
  },
  vendorRejected: {
    vars: ["reason", "link"],
    en: "Your vendor account was not approved: {{1}}. See what to change at {{2}} and try again.",
    ur: "Aap ka vendor account approve nahin hua: {{1}}. {{2}} par dekhein kya badalna hai aur dobara koshish karein.",
  },
  approvalNeeded: {
    vars: ["listing", "link"],
    en: 'Listing waiting for approval: "{{1}}". Review it at {{2}} in the admin area.',
    ur: 'Listing approval ka intezar kar rahi hai: "{{1}}". Admin mein {{2}} par review karein.',
  },
  tripRequestNew: {
    vars: ["trip", "link"],
    en: "A trip request that matches your listings was posted: {{1}}. See the details at {{2}} on Pahar Safar.",
    ur: "Aap ki listings se milti hui ek trip request aayi hai: {{1}}. Tafseel {{2}} par dekhein.",
  },
  offerReceived: {
    vars: ["name", "price", "trip", "link"],
    en: "New offer: {{1}} offered {{2}} for your trip {{3}}. Compare the offers at {{4}} before you book.",
    ur: "Nayi offer: {{1}} ne {{2}} ki offer bheji hai, trip: {{3}}. Book karne se pehle {{4}} par offers compare karein.",
  },
  offerAccepted: {
    vars: ["trip", "link"],
    en: "Your offer for {{1}} was accepted and the booking is confirmed. See the booking at {{2}} on Pahar Safar.",
    ur: "Aap ki offer {{1}} ke liye accept ho gayi aur booking confirm hai. Booking {{2}} par dekhein.",
  },
  offerNotChosen: {
    vars: ["trip", "link"],
    en: "Your offer for {{1}} was not chosen and the trip request is now closed. See the details at {{2}} on Pahar Safar.",
    ur: "Aap ki offer {{1}} ke liye nahin chuni gayi aur trip request ab band hai. Tafseel {{2}} par dekhein.",
  },
  requestQuestion: {
    vars: ["trip", "link"],
    en: "A vendor asked a question about your trip {{1}}. Answer it at {{2}} on Pahar Safar.",
    ur: "Ek vendor ne aap ki trip {{1}} ke baare mein sawal poocha hai. Jawab {{2}} par dein.",
  },
  questionAnswered: {
    vars: ["trip", "link"],
    en: "The traveller answered your question about {{1}}. Read the answer at {{2}} on Pahar Safar.",
    ur: "Musafir ne {{1}} ke baare mein aap ke sawal ka jawab de diya. Jawab {{2}} par parhein.",
  },
  kycSubmitted: {
    vars: ["name", "link"],
    en: "Identity check waiting: {{1}} sent documents for review. Review them at {{2}} in the admin area.",
    ur: "Shanakht ki jaanch: {{1}} ne documents review ke liye bheje hain. Admin mein {{2}} par dekhein.",
  },
  kycApproved: {
    vars: ["link"],
    en: "Your identity check on Pahar Safar is approved. Open {{1}} to continue.",
    ur: "Pahar Safar par aap ki shanakht ki jaanch approve ho gayi hai. Aage barhne ke liye {{1}} kholein.",
  },
  kycRejected: {
    vars: ["reason", "link"],
    en: "Your identity check was not approved: {{1}}. Send new documents at {{2}} to try again.",
    ur: "Aap ki shanakht ki jaanch approve nahin hui: {{1}}. Dobara koshish ke liye {{2}} par naye documents bhejein.",
  },
  teamInvite: {
    vars: ["name", "link"],
    en: "Team request: {{1}} wants to add you to their team. Accept or decline at {{2}} on Pahar Safar.",
    ur: "Team request: {{1}} aap ko apni team mein shamil karna chahte hain. {{2}} par accept ya decline karein.",
  },
  teamRequest: {
    vars: ["name", "link"],
    en: "Team request: {{1}} asked to join your team. Accept or decline at {{2}} on Pahar Safar.",
    ur: "Team request: {{1}} aap ki team mein shamil hona chahte hain. {{2}} par accept ya decline karein.",
  },
  teamAccepted: {
    vars: ["name", "link"],
    en: "Team update: {{1}} accepted your team request. See your team at {{2}} on Pahar Safar.",
    ur: "Team update: {{1}} ne aap ki team request accept kar li hai. Apni team {{2}} par dekhein.",
  },
  passwordChanged: {
    vars: ["link"],
    en: "Your Pahar Safar password was changed. If this was not you, reset it at {{1}} now and contact support.",
    ur: "Aap ka Pahar Safar password badal diya gaya hai. Agar yeh aap ne nahin kiya to foran {{1}} par reset karein aur support se rabta karein.",
  },
  roleChanged: {
    vars: ["name", "link"],
    en: "Your Pahar Safar account role is now {{1}}. Sign in at {{2}} to see what changed.",
    ur: "Aap ke Pahar Safar account ka role ab {{1}} hai. Tabdeeli dekhne ke liye {{2}} par sign in karein.",
  },
  bookingCancelledByAdmin: {
    vars: ["listing", "reason", "link"],
    en: 'Pahar Safar cancelled the booking for "{{1}}": {{2}}. See the details at {{3}} on Pahar Safar.',
    ur: 'Pahar Safar ne "{{1}}" ki booking cancel kar di hai: {{2}}. Tafseel {{3}} par dekhein.',
  },
  disputeReceived: {
    vars: ["listing", "link"],
    en: 'We received your report about "{{1}}". Pahar Safar will look into it and contact you. Follow it at {{2}} on Pahar Safar.',
    ur: 'Humein "{{1}}" ke baare mein aap ki shikayat mil gayi hai. Pahar Safar jaanch kar ke aap se rabta karega. {{2}} par dekhte rahein.',
  },
  disputeOpenedVendor: {
    vars: ["listing", "link"],
    en: 'The traveller reported a problem with the trip on "{{1}}". Pahar Safar will look into it, and the trip does not complete on its own until then. See {{2}} for details.',
    ur: 'Musafir ne "{{1}}" wale safar mein masla report kiya hai. Pahar Safar jaanch karega, aur tab tak safar khud mukammal nahin hoga. Tafseel {{2}} par dekhein.',
  },
  disputeNew: {
    vars: ["name", "listing", "link"],
    en: 'Problem reported: {{1}} reported a problem with a trip on "{{2}}". Review it at {{3}} in the admin area.',
    ur: 'Masla report hua: {{1}} ne "{{2}}" wale safar mein masla report kiya hai. Admin mein {{3}} par dekhein.',
  },
  reportReceived: {
    vars: ["listing", "link"],
    en: 'Thank you for reporting "{{1}}". Pahar Safar staff will look into it. See your updates at {{2}} on Pahar Safar.',
    ur: 'Shukriya, aap ne "{{1}}" report kiya. Pahar Safar staff iski jaanch karega. Apni updates {{2}} par dekhein.',
  },
  reportNew: {
    vars: ["name", "listing", "reason", "link"],
    en: 'New report: {{1}} reported "{{2}}". Reason: {{3}}. Review it at {{4}} in the admin area.',
    ur: 'Nayi report: {{1}} ne "{{2}}" ko report kiya hai. Wajah: {{3}}. Admin mein {{4}} par dekhein.',
  },
  reportResolved: {
    vars: ["listing", "reason", "link"],
    en: 'Thank you for your report about "{{1}}". Pahar Safar looked into it: {{2}}. See your updates at {{3}} on Pahar Safar.',
    ur: 'Shukriya, aap ki "{{1}}" wali report par Pahar Safar ne jaanch kar li hai: {{2}}. Apni updates {{3}} par dekhein.',
  },
  disputeResolvedCompleted: {
    vars: ["listing", "reason", "link"],
    en: 'Pahar Safar resolved the problem reported on "{{1}}": the trip is completed. Note: {{2}}. See {{3}} for details.',
    ur: 'Pahar Safar ne "{{1}}" wale masle ka faisla kar diya hai: safar mukammal hai. Note: {{2}}. Tafseel {{3}} par dekhein.',
  },
  disputeResolvedCancelled: {
    vars: ["listing", "reason", "link"],
    en: 'Pahar Safar resolved the problem reported on "{{1}}": the trip is cancelled. Note: {{2}}. See {{3}} for details.',
    ur: 'Pahar Safar ne "{{1}}" wale masle ka faisla kar diya hai: safar cancel hai. Note: {{2}}. Tafseel {{3}} par dekhein.',
  },
  twoFactorReset: {
    vars: ["link"],
    en: "Pahar Safar staff reset your two-step sign-in. Set it up again with your authenticator app at {{1}} when you next sign in.",
    ur: "Pahar Safar staff ne aap ka two-step sign-in reset kar diya hai. Agli baar sign in par {{1}} par authenticator app se dobara set karein.",
  },
  tripRequestClosedByAdmin: {
    vars: ["trip", "reason", "link"],
    en: "Pahar Safar closed your trip request ({{1}}): {{2}}. See the details at {{3}} on Pahar Safar.",
    ur: "Pahar Safar ne aap ki trip request ({{1}}) band kar di hai: {{2}}. Tafseel {{3}} par dekhein.",
  },
  accountSuspended: {
    vars: ["reason", "link"],
    en: "Your Pahar Safar account has been suspended: {{1}}. If you think this is a mistake, see {{2}} or contact support.",
    ur: "Aap ka Pahar Safar account suspend kar diya gaya hai: {{1}}. Agar yeh ghalti hai to {{2}} dekhein ya support se rabta karein.",
  },
  cancelWarning: {
    vars: ["link"],
    en: "Warning: you cancelled a confirmed booking. Cancellations lower your place in search and can limit your account. Please only accept trips you can run. Details: {{1}} on Pahar Safar.",
    ur: "Tanbeeh: aap ne ek confirm booking cancel ki hai. Cancellation se search mein aap ki jagah neeche jati hai aur account mehdood ho sakta hai. Sirf woh trips accept karein jo aap chala sakein. Tafseel {{1}} par.",
  },
  cancelFinalWarning: {
    vars: ["count", "link"],
    en: "Final warning: {{1}} cancelled bookings in the last 90 days. Your listings now appear lower in search, and one more stops you adding new listings. Details: {{2}} on Pahar Safar.",
    ur: "Aakhri warning: pichle 90 din mein {{1}} bookings cancel hui hain. Aap ki listings ab search mein neeche hain, aur ek aur cancellation par aap nayi listings add nahin kar sakenge. Tafseel {{2}} par.",
  },
  cancelRestricted: {
    vars: ["count", "link"],
    en: "Your account is restricted after {{1}} cancelled bookings in the last 90 days. You cannot add new listings and are not shown as Top rated until older cancellations pass 90 days. Details: {{2}} on Pahar Safar.",
    ur: "Pichle 90 din mein {{1}} cancellations ki wajah se aap ka account mehdood hai. Jab tak purani cancellations 90 din se purani na hon, aap nayi listings add nahin kar sakte aur Top rated nahin dikhenge. Tafseel {{2}} par.",
  },
  cancelUnderReview: {
    vars: ["count", "link"],
    en: "Your account is under review after {{1}} cancelled bookings in the last 90 days. Our team will contact you and may suspend the account. Details: {{2}} on Pahar Safar.",
    ur: "Pichle 90 din mein {{1}} cancellations ki wajah se aap ka account review mein hai. Hamari team aap se rabta karegi aur account suspend ho sakta hai. Tafseel {{2}} par.",
  },
  cancelReviewNeeded: {
    vars: ["name", "count", "link"],
    en: "Account to review: {{1}} cancelled {{2}} confirmed bookings in 90 days. Review it at {{3}} in the admin area.",
    ur: "Account review karein: {{1}} ne 90 din mein {{2}} confirm bookings cancel ki hain. Admin mein {{3}} par dekhein.",
  },
  newMessage: {
    vars: ["name", "trip", "link"],
    en: "New message: {{1}} wrote to you about {{2}}. Read and reply at {{3}} on Pahar Safar.",
    ur: "Naya message: {{1}} ne {{2}} ke baare mein message bheja hai. {{3}} par parh kar jawab dein.",
  },
};

// Example values Meta asks for with each variable when a template is submitted.
export const SAMPLE_VALUES: Record<TemplateVar, string> = {
  name: "Ayesha Khan",
  listing: "Stone guest house in Karimabad",
  rating: "5",
  reason: "The photos do not match the rooms",
  trip: "Hunza, 12 to 15 March, 2 people",
  price: "Rs 45,000",
  count: "3",
  link: "https://paharsafar.com/bookings",
};

// WhatsApp refuses a variable with a new line, a tab or more than four spaces in a row,
// and an empty one. Long values are cut so the whole message stays well inside the limit.
export const PARAM_MAX = 120;
export const REASON_MAX = 300;
export const LINK_MAX = 200;

export function paramMax(key: TemplateVar) {
  return key === "reason" ? REASON_MAX : key === "link" ? LINK_MAX : PARAM_MAX;
}
export const EMPTY_PARAM = "-";

export function cleanParam(value: string | undefined, max = PARAM_MAX) {
  const flat = (value ?? "").replace(/\s+/g, " ").trim();
  if (!flat) return EMPTY_PARAM;
  const chars = Array.from(flat);
  return chars.length > max ? `${chars.slice(0, max - 1).join("").trimEnd()}…` : flat;
}

// A reason is a sentence the template follows with its own full stop, so its last one goes.
export function cleanReason(value: string | undefined) {
  return cleanParam(value?.trim().replace(/[.。]+$/, ""), paramMax("reason"));
}

// The values for {{1}}, {{2}}… of the event's template, in order.
export function templateParams(type: NotificationType, params: NotificationParams, link: string) {
  return WHATSAPP_TEMPLATES[type].vars.map((key) =>
    key === "link" ? cleanParam(link, paramMax(key)) : key === "reason" ? cleanReason(params.reason) : cleanParam(params[key]),
  );
}

export function fillTemplate(body: string, values: string[]) {
  return body.replace(/\{\{(\d+)\}\}/g, (_, n: string) => values[Number(n) - 1] ?? "");
}

// One line, so a value can never add a header to the email.
export function emailSubject(type: NotificationType, params: NotificationParams) {
  const clean: NotificationParams = {};
  for (const [key, value] of Object.entries(params ?? {})) clean[key as keyof NotificationParams] = cleanParam(value);
  return EMAIL_SUBJECTS[type](clean).replace(/\s+/g, " ").trim();
}

export type WhatsAppLanguage = "en" | "ur";

// Which approved version to send. Meta's code for Urdu is "ur".
export function whatsappLanguage(value = process.env.WHATSAPP_LANGUAGE): WhatsAppLanguage {
  return value?.trim().toLowerCase() === "ur" ? "ur" : "en";
}

// docs/whatsapp-templates.md, the texts to submit to Meta.
export function templatesDoc() {
  const types = Object.keys(WHATSAPP_TEMPLATES) as NotificationType[];
  const lines = [
    "# WhatsApp templates to submit to Meta",
    "",
    "<!-- Made from src/lib/whatsapp-templates.ts by `npm run templates:doc`. Do not edit by hand: a test fails if this file and the code differ. -->",
    "",
    `Pahar Safar sends one WhatsApp template per event, ${types.length} in all. Each one must be approved by Meta before it can be sent. Until a template is approved, sends of that event fail and are recorded as failed on the notification; the email and the bell in the app still work.`,
    "",
    "## How to submit one",
    "",
    "1. Open WhatsApp Manager (business.facebook.com → WhatsApp accounts → Manage templates) and click **Create template**.",
    "2. Category: **Utility**. Type: **Default**.",
    "3. Name: copy the name below exactly (small letters and underscores).",
    "4. Languages: add **English** (plain English, code `en`, not English (US) or English (UK)) and **Urdu** (code `ur`). Paste the English body under English and the Roman Urdu body under Urdu.",
    "5. Leave the header, footer and buttons empty.",
    "6. Under each body, Meta asks for a sample of every variable. Use the samples listed below.",
    "7. Submit. Approval usually takes from a few minutes to a day.",
    "",
    "Then choose which language is sent with `WHATSAPP_LANGUAGE` in hPanel: `en` (the default) or `ur`. With `ur`, an event whose Urdu version is not approved yet is sent in English instead.",
    "",
    "Keep the category Utility. If Meta moves a template to Marketing, send it back as Utility after removing any wording that invites the person to do something new; each body only says what happened and links to the page.",
    "",
    "Meta can reject Roman Urdu (Urdu written in English letters) under the Urdu language. If it does, keep the English version, leave `WHATSAPP_LANGUAGE` unset, and resubmit the Urdu version later if you want it.",
    "",
    "If you change a text after approval, submit it again and wait for the new approval before releasing the change.",
    "",
    "## The templates",
    "",
  ];
  for (const type of types) {
    const template = WHATSAPP_TEMPLATES[type];
    lines.push(`### ${templateName(type)}`, "");
    lines.push("Category: Utility", "");
    lines.push("**English**", "", "```text", template.en, "```", "");
    lines.push("**Urdu (Roman Urdu)**", "", "```text", template.ur, "```", "");
    lines.push("Samples:", "");
    template.vars.forEach((key, i) => lines.push(`- {{${i + 1}}}: ${SAMPLE_VALUES[key]}`));
    lines.push("");
  }
  return lines.join("\n");
}
