import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBalance } from "@automovie/interface";

import { shift } from "./shift";

const law: IAutoMovieMotionHumanBalance = {
  by: "trunk",
  from: { event: "start" },
  to: { event: "end" },
  weight: 0.5,
  ramp: { in: 0.1, out: 0.2 },
};

describe("shift", () => {
  test("requests no shift without a balance parameter", () => {
    assert.equal(shift(undefined, { balance: law }).value, null);
    assert.equal(shift({}, { balance: law }).value, null);
  });

  test("fills each absent field from the law and keeps each given one", () => {
    assert.deepEqual(shift({ balance: { by: "hips" } }, { balance: law }).value, {
      by: "hips",
      weight: 0.5,
      from: { event: "start" },
      to: { event: "end" },
      ramp: { in: 0.1, out: 0.2 },
    });
  });

  test("defaults to a full weight and no ramp when neither names them", () => {
    const resolved = shift({
      balance: { by: "hips", from: { event: "start" }, to: { event: "end" } },
    });
    assert.deepEqual(resolved.value, {
      by: "hips",
      weight: 1,
      from: { event: "start" },
      to: { event: "end" },
      ramp: { in: 0, out: 0 },
    });
  });

  test("copies the bounds and ramp so the caller's objects stay its own", () => {
    const given: IAutoMovieMotionHumanBalance = {
      by: "hips",
      from: { event: "start" },
      to: { event: "end" },
      ramp: { in: 0, out: 0 },
    };
    const resolved = shift({ balance: given });
    assert.ok(resolved.success && resolved.value !== null);
    assert.notEqual(resolved.value.from, given.from);
    assert.notEqual(resolved.value.to, given.to);
    assert.notEqual(resolved.value.ramp, given.ramp);
  });

  test("refuses a missing part, bound or invalid value in field order", () => {
    const missing = [
      { balance: {}, axes: ["balance.by", "balance.from", "balance.to"] },
      { balance: { by: "hips" }, axes: ["balance.from", "balance.to"] },
      { balance: { by: "hips", from: { event: "start" } }, axes: ["balance.to"] },
    ] satisfies IInvalidBalanceCase[];
    for (const { balance, axes } of missing) {
      const result = shift({ balance });
      assert.ok(!result.success && result.value === null);
      assert.deepEqual(result.errors.map((error) => error.axis), axes);
    }
    const invalid = [
      { balance: { weight: -0.01 }, axes: ["balance.weight"] },
      { balance: { weight: 1.01 }, axes: ["balance.weight"] },
      { balance: { ramp: { in: -1, out: 0 } }, axes: ["balance.ramp.in"] },
      { balance: { ramp: { in: 0, out: -1 } }, axes: ["balance.ramp.out"] },
    ] satisfies IInvalidBalanceCase[];
    for (const { balance, axes } of invalid) {
      const result = shift({ balance }, { balance: law });
      assert.ok(!result.success && result.value === null);
      assert.deepEqual(result.errors.map((error) => error.axis), axes);
    }
  });

  test("admits the weight bounds themselves", () => {
    for (const weight of [0, 1])
      assert.equal(
        shift({ balance: { weight } }, { balance: law }).value?.weight,
        weight,
      );
  });
});

/** A rejected balance request and the fields it cannot supply. */
interface IInvalidBalanceCase {
  balance: IAutoMovieMotionHumanBalance;
  axes: string[];
}
