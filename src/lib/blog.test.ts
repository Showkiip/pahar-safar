import assert from "node:assert/strict";
import { test } from "node:test";
import { parseArticle, parseInline, readingMinutes, safeHref, slugify, topicFromSlug, wordCount } from "./blog";

test("slugify makes clean addresses", () => {
  assert.equal(slugify("  Best Time to Visit Hunza: A Guide! "), "best-time-to-visit-hunza-a-guide");
  assert.equal(slugify("Café & Chapshuro"), "cafe-chapshuro");
  assert.equal(slugify("ہنزہ"), "");
  assert.ok(slugify("word ".repeat(60)).length <= 90);
  assert.ok(!slugify("word ".repeat(60)).endsWith("-"));
});

test("safeHref allows site and web links only", () => {
  assert.deepEqual(safeHref("/blog/x"), { href: "/blog/x", external: false });
  assert.equal(safeHref("https://example.com/a")?.external, true);
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.com", "/\\evil.com", "nonsense"]) {
    assert.equal(safeHref(bad), null, bad);
  }
});

test("parseInline reads bold, italic and links, and drops unsafe links to text", () => {
  assert.deepEqual(parseInline("a **b** *c*"), [
    { kind: "text", text: "a " },
    { kind: "bold", text: "b" },
    { kind: "text", text: " " },
    { kind: "italic", text: "c" },
  ]);
  assert.deepEqual(parseInline("[Hunza](/pakistan/hunza)"), [{ kind: "link", text: "Hunza", href: "/pakistan/hunza", external: false }]);
  assert.deepEqual(parseInline("[click](javascript:alert(1))").filter((p) => p.kind === "link"), []);
});

test("parseArticle builds blocks and never produces an h1", () => {
  const blocks = parseArticle("# One\n\nFirst line\nsecond line\n\n### Two\n- a\n- b\n\n1. c\n\n> said\n> more\n\n## One");
  assert.deepEqual(blocks, [
    { type: "heading", level: 2, text: "One", id: "one" },
    { type: "paragraph", text: "First line second line" },
    { type: "heading", level: 3, text: "Two", id: "two" },
    { type: "list", ordered: false, items: ["a", "b"] },
    { type: "list", ordered: true, items: ["c"] },
    { type: "quote", text: "said more" },
    { type: "heading", level: 2, text: "One", id: "one-2" },
  ]);
});

test("HTML in an article stays as plain text", () => {
  assert.deepEqual(parseArticle("<script>alert(1)</script>"), [{ type: "paragraph", text: "<script>alert(1)</script>" }]);
});

test("reading time counts visible words", () => {
  assert.equal(wordCount("## Two words\n\nA [linked word](/x) here"), 6);
  assert.equal(readingMinutes("short"), 1);
  assert.equal(readingMinutes("word ".repeat(401)), 3);
});

test("topicFromSlug maps addresses to topics", () => {
  assert.equal(topicFromSlug("roads-and-routes"), "ROADS");
  assert.equal(topicFromSlug("nope"), null);
});
