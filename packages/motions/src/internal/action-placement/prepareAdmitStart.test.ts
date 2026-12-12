import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { prepareAdmitStart } from "./prepareAdmitStart";

describe("prepareAdmitStart", () => {
  const previous = { name: "walk", entryTime: 2 };

  test("admits a start at or after the floor, within a nanosecond", () => {
    const admit = prepareAdmitStart("sit", previous, 2);
    for (const start of [2, 3, 2 - 1e-10]) {
      const result = admit(start);
      assert.ok(result.success);
      assert.equal(result.value, null);
    }
  });

  test("carries the floor and attempted time for a rejected start", () => {
    const beforeWalk = prepareAdmitStart("sit", previous, 2)(1.5);
    const beforeFilm = prepareAdmitStart("sit", previous, -1)(-2);
    const noPrevious = prepareAdmitStart("sit", undefined, 1)(0.5);
    for (const result of [beforeWalk, beforeFilm, noPrevious]) {
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.kind, "cut");
      assert.equal(result.errors[0]?.axis, "sync");
    }
    assert.ok(!beforeWalk.success && !beforeFilm.success && !noPrevious.success);
    assert.deepEqual(beforeWalk.errors[0]?.feasible, { kind: "range", minimum: 2, maximum: null, unit: "s" });
    assert.deepEqual(beforeFilm.errors[0]?.feasible, { kind: "range", minimum: 0, maximum: null, unit: "s" });
    assert.deepEqual(noPrevious.errors[0]?.feasible, { kind: "range", minimum: 1, maximum: null, unit: "s" });
    assert.equal(beforeWalk.errors[0]?.location?.filmTime, 1.5);
    assert.equal(beforeWalk.errors[0]?.reason, "sit would start at 1.50 s, before walk begins at 2.00 s");
    assert.equal(beforeFilm.errors[0]?.reason, "sit would start at -2.00 s, before the film begins");
    assert.equal(noPrevious.errors[0]?.reason, "sit would start at 0.50 s, before the film begins");
  });
});
