// Run with `npm run check`. Fails loudly if language negotiation breaks.
// English is the only locale today, so every header must land on "en". Add cases with each new locale.
import assert from "node:assert/strict";
import { directionOf, hasLocale, negotiate } from "../src/shared/i18n/config.ts";

assert.equal(negotiate(null), "en");
assert.equal(negotiate(""), "en");
assert.equal(negotiate("en-GB,en;q=0.9"), "en");
assert.equal(negotiate("fr-FR,de;q=0.7"), "en"); // unsupported languages fall back
assert.equal(negotiate("hi;q=0.9,en;q=0.2"), "en"); // a removed locale is never chosen
assert.equal(hasLocale("hi"), false);
assert.equal(directionOf("en"), "ltr");
console.log("i18n checks: ok");

// Plural forms.
import { plural } from "../src/shared/i18n/plural.ts";
const steps = { one: "{count} open step", other: "{count} open steps" };
assert.equal(plural("en", steps, 1), "1 open step");
assert.equal(plural("en", steps, 11), "11 open steps");
assert.equal(plural("en", steps, 0), "0 open steps");
assert.equal(plural("en", { other: "{count} x" }, 1), "1 x"); // falls back to "other"
console.log("plural checks: ok");
