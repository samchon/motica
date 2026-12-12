
import assert from "node:assert/strict";
import { test } from "vitest";
import { requireVideoValue } from "../test/requireVideoValue";
import { readVideoFrameRate } from "./readVideoFrameRate";

void test("keeps integer, decimal and NTSC inputs on their own rational clocks", () => {
  assert.deepEqual(requireVideoValue(readVideoFrameRate(30)), { numerator: 30, denominator: 1 });
  assert.deepEqual(requireVideoValue(readVideoFrameRate(24)), { numerator: 24, denominator: 1 });
  assert.deepEqual(requireVideoValue(readVideoFrameRate(0.5)), { numerator: 1, denominator: 2 });
  assert.deepEqual(requireVideoValue(readVideoFrameRate(29.97)), { numerator: 2997, denominator: 100 });
  assert.deepEqual(requireVideoValue(readVideoFrameRate(30_000 / 1001)), { numerator: 30_000, denominator: 1001 });
});

void test("refuses numeric clocks outside a positive representable encoder rate", () => {
  const excessive: ReturnType<typeof readVideoFrameRate> = readVideoFrameRate(2_147_483_651);
  const zero: ReturnType<typeof readVideoFrameRate> = readVideoFrameRate(0);
  assert.equal(excessive.success, false);
  assert.equal(excessive.value, null);
  assert.equal(excessive.errors[0]?.kind, "frame-rate");
  assert.match(excessive.errors[0]?.reason ?? "", /exceeds FFmpeg's range/u);
  assert.equal(zero.success, false);
  assert.equal(zero.value, null);
  assert.equal(zero.errors[0]?.kind, "frame-rate");
  assert.match(zero.errors[0]?.reason ?? "", /no positive FFmpeg representation/u);
});
