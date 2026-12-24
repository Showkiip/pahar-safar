import assert from "node:assert/strict";
import { test } from "node:test";
import { attachmentName, checkMessage, cleanBody, MESSAGE_MAX, VENDOR_MESSAGES_BEFORE_REPLY, vendorMustWait } from "./chat-rules";
import { t } from "./strings";

test("an empty message needs a file", () => {
  assert.equal(checkMessage("", 0, true), t.chat.emptyMessage);
  assert.equal(checkMessage("", 1, true), null);
});

test("contact details wait for a confirmed booking", () => {
  assert.equal(checkMessage("Call me on 0300 1234567", 0, false), t.contact.blocked);
  assert.equal(checkMessage("mail me at ali@example.com", 0, false), t.contact.blocked);
  assert.equal(checkMessage("wa.me/923001234567", 0, false), t.contact.blocked);
  assert.equal(checkMessage("Call me on 0300 1234567", 0, true), null);
  assert.equal(checkMessage("Is the road to Fairy Meadows open in May?", 0, false), null);
});

test("long messages and too many files are refused", () => {
  assert.equal(checkMessage("a".repeat(MESSAGE_MAX + 1), 0, true), t.chat.tooLong(MESSAGE_MAX));
  assert.notEqual(checkMessage("hi", 4, true), null);
});

test("whitespace is tidied", () => {
  assert.equal(cleanBody("  hello  \r\n\n\n\n\nthere \n"), "hello\n\n\nthere");
});

test("attachment names are safe and keep the right extension", () => {
  assert.equal(attachmentName("Hunza plan.PDF", "application/pdf"), "Hunza plan.pdf");
  assert.equal(attachmentName("<script>.png", "image/jpeg"), "script.jpg");
  assert.equal(attachmentName("", "image/webp"), "file.webp");
  assert.equal(attachmentName("call 0300 1234567.pdf", "application/pdf"), "file.pdf");
  assert.equal(attachmentName("ali at gmail dot com.png", "image/png"), "file.png");
});

test("a vendor without an offer waits for the traveller after a few messages", () => {
  const n = VENDOR_MESSAGES_BEFORE_REPLY;
  assert.equal(vendorMustWait(n - 1, false, false), null);
  assert.equal(vendorMustWait(n, false, false), t.chat.waitForReply(n));
  assert.equal(vendorMustWait(n + 5, true, false), null);
  assert.equal(vendorMustWait(n + 5, false, true), null);
});
