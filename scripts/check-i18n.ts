// Run with `npm run check`. Fails loudly if the locale config or plural forms break.
import assert from "node:assert/strict";
import { directionOf, hasLocale } from "../src/shared/i18n/config.ts";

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
