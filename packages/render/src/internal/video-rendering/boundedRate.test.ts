import assert from "node:assert/strict";
import { test } from "vitest";
import { boundedRate } from "./boundedRate";

test("keeps a rate whose reduced terms fit the limit", () => {
  assert.deepEqual(boundedRate(30000n, 1001n, 65535n), { numerator: 30000, denominator: 1001 });
  assert.deepEqual(boundedRate(60n, 2n, 65535n), { numerator: 30, denominator: 1 });
  assert.deepEqual(boundedRate(24n, 1n, 65535n), { numerator: 24, denominator: 1 });
});

test("picks the best approximation whose terms fit the limit", () => {
  // 355 / 113 is the best rational approximation of pi below a thousand.
  assert.deepEqual(boundedRate(314159265n, 100000000n, 1000n), { numerator: 355, denominator: 113 });
  // 3 / 2 beats 4 / 3 for 10 / 7 with terms of at most five.
  assert.deepEqual(boundedRate(10n, 7n, 5n), { numerator: 3, denominator: 2 });
});

test("takes a semiconvergent when it is closer than the last convergent", () => {
  // For 7 / 5 within four: 4 / 3 is 1 / 15 away, 3 / 2 is 1 / 10 away.
  assert.deepEqual(boundedRate(7n, 5n, 4n), { numerator: 4, denominator: 3 });
});
