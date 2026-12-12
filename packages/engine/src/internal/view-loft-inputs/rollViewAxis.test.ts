import { readGeometryRefusal } from "../test/engine/geometry/readGeometryRefusal";
import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieViewAxis } from "@automovie/interface";


import { rollViewAxis } from "./rollViewAxis";

describe("rollViewAxis", () => {
  // A straight axis up y whose section plane spans x and z.
  const base: IAutoMovieViewAxis.IAxis = {
    at: (station: number) => ({ origin: [0, station, 0], u: [1, 0, 0], v: [0, 0, 1] }),
  };
  const near = (actual: readonly number[], expected: readonly number[]): void =>
    actual.forEach((x, i) => assert.ok(Math.abs(x - expected[i]!) < 1e-12, `${i}: ${x} vs ${expected[i]}`));

  test("keeps the base frame before the roll and turns u onto the target after it", () => {
    const rolled = rollViewAxis(base, 0, 10, [0, 0, 2]);
    assert.ok(rolled.success);
    const before = rolled.value.at(-1);
    near(before.u, [1, 0, 0]);
    near(before.v, [0, 0, 1]);
    const after = rolled.value.at(12);
    near(after.origin, [0, 12, 0]);
    near(after.u, [0, 0, 1]);
    near(after.v, [-1, 0, 0]);
  });

  test("turns part way inside the roll while keeping an orthonormal plane", () => {
    const rolled = rollViewAxis(base, 0, 10, [0, 0, 1]);
    assert.ok(rolled.success);
    const middle = rolled.value.at(5);
    const dot = (a: readonly number[], b: readonly number[]): number => a.reduce((sum, x, i) => sum + x * b[i]!, 0);
    assert.ok(Math.abs(dot(middle.u, middle.v)) < 1e-12 && Math.abs(dot(middle.u, middle.u) - 1) < 1e-12);
    assert.ok(middle.u[0] > 0 && middle.u[2] > 0, `${middle.u}`);
  });

  test("returns the base axis when the target already lies along u", () => {
    const rolled = rollViewAxis(base, 0, 10, [3, 0, 0]);
    assert.deepEqual(rolled, { success: true, value: base });
  });

  test("refuses stations that do not increase, a zero target and a target along the normal", () => {
    const up: AutoMovieVector3Tuple = [0, 0, 1];
    assert.deepEqual(readGeometryRefusal(rollViewAxis(base, 10, 10, up)), "material roll needs increasing stations with positive separation");
    assert.deepEqual(readGeometryRefusal(rollViewAxis(base, 0, 10, [0, 0, 0])), "material roll target is zero");
    const along = rollViewAxis(base, 0, 10, [0, 1, 0]);
    assert.equal(along.success, false);
    assert.match(!along.success ? readGeometryFailureReason(along) : "", /relative normal projection 0 must exceed/);
  });
});
