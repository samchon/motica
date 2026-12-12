import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { crutchStairsFlightResolve } from "./crutchStairsFlightResolve";
import { isHumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";

describe("crutchStairsFlightResolve", () => {
  test("orders crutch moves in the second half of each step going up and the first half going down", () => {
    const up = crutchStairsFlightResolve(
      { left: "crutchL", right: "crutchR", count: 2, duration: 2.0, direction: "up" },
      0.9,
      0.26,
    );
    assert.equal(up.sign, 1);
    assert.equal(up.ready, 0.5);
    assert.deepEqual(up.moves, [
      { start: 1.5, end: 2.5, level: 0 },
      { start: 3.5, end: 4.5, level: 1 },
    ]);

    const down = crutchStairsFlightResolve(
      { left: "crutchL", right: "crutchR", count: 2, duration: 2.0, direction: "down" },
      0.9,
      0.26,
    );
    assert.equal(down.sign, -1);
    assert.deepEqual(down.moves, [
      { start: 0.5, end: 1.5, level: 0 },
      { start: 2.5, end: 3.5, level: 1 },
    ]);
  });

  test("refuses excessive risers, short treads, zero counts, and non-positive step times", () => {
    assert.throws(
      () => crutchStairsFlightResolve({ left: "crutchL", right: "crutchR", count: 0 }, 0.9, 0.26),
      (err: unknown) => isHumanMotionAbort(err) && err.axis === "count",
    );
    assert.throws(
      () => crutchStairsFlightResolve({ left: "crutchL", right: "crutchR", count: 2, riser: 0.4 }, 0.9, 0.26),
      (err: unknown) => isHumanMotionAbort(err) && err.axis === "riser",
    );
    assert.throws(
      () => crutchStairsFlightResolve({ left: "crutchL", right: "crutchR", count: 2, tread: 0.1 }, 0.9, 0.26),
      (err: unknown) => isHumanMotionAbort(err) && err.axis === "tread",
    );
    assert.throws(
      () => crutchStairsFlightResolve({ left: "crutchL", right: "crutchR", count: 2, duration: 0 }, 0.9, 0.26),
      (err: unknown) => isHumanMotionAbort(err) && err.axis === "seconds",
    );
  });
});
