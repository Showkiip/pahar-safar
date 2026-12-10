import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ageOn,
  canRespond,
  canTransact,
  formatCnic,
  kycDocs,
  kycState,
  normalizeCnic,
  normalizePassport,
  normalizeRegistration,
  parseAccountType,
} from "./accounts";

test("account type pairs a kind with a type that fits it", () => {
  assert.deepEqual(parseAccountType("COMPANY:HOTEL"), { kind: "COMPANY", providerType: "HOTEL" });
  assert.deepEqual(parseAccountType("INDIVIDUAL:GUIDE"), { kind: "INDIVIDUAL", providerType: "GUIDE" });
  assert.deepEqual(parseAccountType("INDIVIDUAL:TOUR_OPERATOR"), { kind: "INDIVIDUAL", providerType: "TOUR_OPERATOR" });
  assert.equal(parseAccountType("INDIVIDUAL:HOTEL"), null);
  assert.equal(parseAccountType("COMPANY:GUIDE"), null);
  assert.equal(parseAccountType(""), null);
  assert.equal(parseAccountType(null), null);
});

test("CNIC accepts dashes or spaces and needs 13 digits", () => {
  assert.equal(normalizeCnic("35202-1234567-1"), "3520212345671");
  assert.equal(normalizeCnic("35202 1234567 1"), "3520212345671");
  assert.equal(normalizeCnic("352021234567"), null);
  assert.equal(normalizeCnic("35202-123456A-1"), null);
  assert.equal(formatCnic("3520212345671"), "35202-1234567-1");
});

test("passport numbers are stored in capitals without spaces", () => {
  assert.equal(normalizePassport("ab 1234567"), "AB1234567");
  assert.equal(normalizePassport("12345"), null);
  assert.equal(normalizePassport("AB-123456"), null);
});

test("registration numbers allow common separators", () => {
  assert.equal(normalizeRegistration(" 0123456-7 "), "0123456-7");
  assert.equal(normalizeRegistration("DTS/GB/2024/118"), "DTS/GB/2024/118");
  assert.equal(normalizeRegistration("x"), null);
  assert.equal(normalizeRegistration("<script>"), null);
});

test("age counts whole years and waits for the birthday", () => {
  assert.equal(ageOn("2008-12-11", "2026-12-10"), 17);
  assert.equal(ageOn("2008-12-10", "2026-12-10"), 18);
  assert.equal(ageOn("1990-01-01", "2026-12-10"), 36);
});

test("documents depend on the ID type and on company accounts", () => {
  const types = (docs: ReturnType<typeof kycDocs>) => docs.map((d) => `${d.type}${d.required ? "" : "?"}`);
  assert.deepEqual(types(kycDocs("CNIC", null)), ["ID_FRONT", "ID_BACK", "SELFIE"]);
  assert.deepEqual(types(kycDocs("PASSPORT", "INDIVIDUAL")), ["ID_FRONT", "SELFIE"]);
  assert.deepEqual(types(kycDocs("CNIC", "COMPANY")), ["ID_FRONT", "ID_BACK", "SELFIE", "BUSINESS_REGISTRATION", "TOURISM_LICENSE?"]);
});

test("booking needs a submitted identity check that was not rejected", () => {
  assert.equal(kycState(null), "UNSUBMITTED");
  assert.equal(canTransact(kycState(null)), false);
  assert.equal(canTransact("PENDING"), true);
  assert.equal(canTransact("APPROVED"), true);
  assert.equal(canTransact("REJECTED"), false);
});

test("only the side that did not ask can answer a team request", () => {
  assert.equal(canRespond({ status: "PENDING", requestedBy: "COMPANY" }, "MEMBER"), true);
  assert.equal(canRespond({ status: "PENDING", requestedBy: "COMPANY" }, "COMPANY"), false);
  assert.equal(canRespond({ status: "ACTIVE", requestedBy: "COMPANY" }, "MEMBER"), false);
});
