import { test } from "node:test";
import assert from "node:assert/strict";
import { mentionedAllergens, saidYes } from "../lib/agent-guard.ts";

test("only a clear yes confirms", () => {
  assert.ok(saidYes("Yes, please"));
  assert.ok(!saidYes("yes but remove the naan"));
  assert.ok(!saidYes("order something"));
});
test("allergies from chat text", () => {
  assert.deepEqual(mentionedAllergens(["I am allergic to soy"]), ["soy"]);
  assert.deepEqual(mentionedAllergens(["no peanuts, gluten free"]), ["peanut", "gluten"]);
});
