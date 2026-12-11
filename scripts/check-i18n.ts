// Run with `npm run check`. Fails loudly if language negotiation breaks.
import assert from "node:assert/strict";
import { directionOf, negotiate } from "../src/shared/i18n/config.ts";

assert.equal(negotiate(null), "en");
assert.equal(negotiate(""), "en");
assert.equal(negotiate("hi-IN,hi;q=0.9,en;q=0.8"), "hi");
assert.equal(negotiate("fr-FR,es;q=0.7"), "es"); // skips an unsupported first choice
assert.equal(negotiate("en;q=0.2,ar;q=0.9"), "ar"); // order by q, not position
assert.equal(negotiate("es;q=0,de"), "en"); // q=0 means "not this"
assert.equal(directionOf("ar"), "rtl");
assert.equal(directionOf("hi"), "ltr");
console.log("i18n checks: ok");
