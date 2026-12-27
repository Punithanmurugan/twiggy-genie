import { test } from "node:test";
import assert from "node:assert/strict";
import { blockReason, isOpen, etaMinutes, type Dish } from "../lib/safety.ts";

const egg: Dish = { veg_type: "egg", jain_friendly: false, allergens: ["egg"] };

test("diet and allergen rules", () => {
  assert.ok(blockReason({ diet: "veg", allergens: [] }, egg));
  assert.ok(blockReason({ diet: "jain", allergens: [] }, egg));
  assert.equal(blockReason({ diet: "eggetarian", allergens: [] }, egg), null);
  assert.ok(blockReason({ diet: "nonveg", allergens: ["egg"] }, egg));
});

test("hours across midnight, in IST", () => {
  const r = { is_open: true, open_hours: "18:00-02:00" };
  assert.equal(isOpen(r, new Date("2026-12-27T19:30:00Z")), true); // 01:00 IST
  assert.equal(isOpen(r, new Date("2026-12-27T06:30:00Z")), false); // 12:00 IST
});

test("eta with no travel is prep time", () => {
  assert.equal(etaMinutes(10, { lat: 13, lng: 77 }, { lat: 13, lng: 77 }), 10);
});
