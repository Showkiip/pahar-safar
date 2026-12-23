import assert from "node:assert/strict";
import test from "node:test";
import { contactExcerpt, digitsView, findContact, hasContactDetails } from "./contact-detection";

const kindOf = (text: string) => findContact(text)?.kind ?? null;

test("finds phone numbers however they are written", () => {
  for (const text of [
    "Call me on 0300 1234567",
    "+92 300-123-4567 anytime",
    "923001234567",
    "WhatsApp 03001234567",
    "0092 300 1234567",
    "92 0300 1234567",
    "my number 300 1234567",
    "345-123-4567",
    "0 3 0 0 1 2 3 4 5 6 7",
    "0-3-0-0-1-2-3-4-5-6-7",
    "03 00 1 2 3 4 5 6 7",
    "zero three zero zero one two three four five six seven",
    "Zero Three Zero Zero 1234567",
    "zero three double zero one two three four five six seven",
    "sifar teen sifar sifar aik do teen char panch chay saat",
    "O3OO 1234567",
    "03OO-1234567",
    "٠٣٠٠١٢٣٤٥٦٧",
    "۰۳۰۰ ۱۲۳۴۵۶۷",
    "０３００１２３４５６７",
    "0300\u200B1234567",
    "(051) 2345678",
    "+44 7700 900123",
    "(0300) 123.4567",
  ]) {
    assert.equal(kindOf(text), "PHONE", text);
  }
});

test("finds emails, also written out in words", () => {
  for (const text of [
    "mail ali@example.com",
    "ali.khan@gmail.com",
    "ali at gmail dot com",
    "ali at gmail.com",
    "ali (at) gmail (dot) com",
    "ali [at] yahoo [dot] com",
    "ali at the rate gmail dot com",
    "ali123 AT hotmail DOT com",
    "write to ali @gmail",
    "my id is ali gmail dot com",
    "alikhan gmail.com",
  ]) {
    assert.equal(kindOf(text), "EMAIL", text);
  }
});

test("finds links and chat handles", () => {
  for (const text of [
    "https://wa.me/923001234567",
    "see http://example.org",
    "ping me at t.me/ali_jeeps",
    "www.alijeeps.pk",
    "visit alijeeps.com for photos",
    "alijeeps dot com",
    "alijeeps (dot) pk",
    "book on booking.com",
    "ALIJEEPS.COM",
    "bit.ly/abc123",
    "insta @ali_jeeps",
    "Instagram: @hunza.tours",
    "chat.whatsapp.com/AbCdEf",
  ]) {
    assert.equal(kindOf(text), "LINK", text);
  }
});

test("lets ordinary prices, dates, times and counts through", () => {
  for (const text of [
    "Land Cruiser 2019, fuel included, 3 days for Rs 45,000",
    "Pickup at 9:30 from Skardu airport, 4 people, 2 bags each",
    "Price 25000 30000 depending on route",
    "Rs 25,000 30,000 35,000 for 2, 3 or 4 people",
    "We drive 120 km to Deosai on 12-06-2027",
    "Trips on 12/06 13/06 14/06 15/06",
    "Departures 10.30 11.30 12.30 13.30",
    "Room 101 102 103 104 are on the first floor",
    "Seasons 2025 2026 2027",
    "Elevation 4,693 m, about 15,400 ft",
    "Rs.5000 per night, Rs. 4500 for 3 nights or more",
    "One driver, two guides and three porters for four days",
    "Day 1 to Day 7, then 2 nights in Hunza",
    "Someone will meet you at the hotel at seven",
    "We stop at Gilgit. Me and my team carry snacks.",
    "A great tour.Me and my wife loved it",
    "Stay at Skardu. Comfortable rooms, heater included",
    "Pvt. Ltd. company, est. 2010",
    "Please do bring a jacket, we sat by the lake till nine",
    "3.5 km walk, 2.5 hours",
    "Fifteen people max, eighteen with the second jeep",
    "A red dot in the map shows the camp",
    "Is the road to Fairy Meadows open in May?",
    "CNIC copy needed: 12345-1234567-1 style",
    "Rates at the rate of 5000 per day",
  ]) {
    assert.equal(findContact(text), null, text);
  }
});

test("reports what it found, in plain digits for phones", () => {
  assert.deepEqual(findContact("call zero three double zero 1234567"), { kind: "PHONE", found: "03001234567" });
  assert.deepEqual(findContact("ali at gmail dot com please"), { kind: "EMAIL", found: "ali at gmail dot com" });
  assert.equal(hasContactDetails("hello"), false);
  assert.equal(hasContactDetails(""), false);
});

test("reads spelled and foreign digits as numbers", () => {
  assert.equal(digitsView("zero three double zero"), "0 3 00");
  assert.equal(digitsView("O3OO"), "0300");
  assert.equal(digitsView("someone often"), "someone often");
});

test("keeps a short excerpt around what was found", () => {
  assert.equal(contactExcerpt("  call   me\n on 0300 ", "x"), "call me on 0300");
  const long = `${"a".repeat(600)} ali@example.com ${"b".repeat(600)}`;
  const cut = contactExcerpt(long, "ali@example.com");
  assert.ok(cut.length <= 500);
  assert.ok(cut.includes("ali@example.com"));
  assert.ok(cut.startsWith("…") && cut.endsWith("…"));
  assert.ok(contactExcerpt("x".repeat(800), "03001234567").startsWith("xxx"));
});
