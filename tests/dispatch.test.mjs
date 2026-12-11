import test from "node:test";
import assert from "node:assert/strict";
import { chooseOffers, fare, arrival } from "../lib/policy.ts";
test("nearest first; full available fleet when no nearby rider", () => {
  const fleet = [
    { id: "a", minutes: 6 },
    { id: "b", minutes: 2 },
  ];
  assert.deepEqual(chooseOffers(fleet, false), ["b"]);
  assert.deepEqual(chooseOffers(fleet, true), ["a", "b"]);
  assert.deepEqual(chooseOffers([{ id: "a", minutes: 6 }], false), ["a"]);
});
test("Dhaka night boundary and parallel preparation", () => {
  assert.equal(fare(3500, new Date("2026-01-01T17:00:00Z")), 7300);
  assert.equal(fare(3500, new Date("2026-01-02T00:00:00Z")), 5800);
  assert.equal(arrival(4, 3, 6), 13);
});
