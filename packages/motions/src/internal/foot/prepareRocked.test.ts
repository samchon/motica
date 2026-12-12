import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { prepareRocked } from "./prepareRocked";

const stops = { start: 0, peak: 1, fall: 2, end: 3 };

test("rises from rest to the signed angle, holds it, then falls back to rest", () => {
  const rocked = prepareRocked(-1, 20, stops);
  assert.ok(nclose(rocked(0), 0, 1e-12));
  assert.equal(rocked(1), -20);
  assert.equal(rocked(1.5), -20);
  assert.ok(nclose(rocked(3), 0, 1e-12));
  let last: number = 0;
  for (let t: number = 0; t <= 1; t += 0.125) {
    assert.ok(rocked(t) <= last + 1e-12);
    last = rocked(t);
  }
});

test("holds the angle to the end when the fall has no length", () => {
  const rocked = prepareRocked(1, 15, { start: 0, peak: 1, fall: 3, end: 3 });
  assert.equal(rocked(3), 15);
});

test("begins at the peak when the rise has no length", (): void => {
  const rocked: (t: number) => number = prepareRocked(1, 15, {
    start: 0, peak: 0, fall: 2, end: 3,
  });
  assert.equal(rocked(-1), 0);
  assert.equal(rocked(0), 15);
  assert.equal(rocked(3), 0);
});
