
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieMotionInvertebrate } from "../../../legged/AutoMovieMotionInvertebrate";
import { wormUndulation } from "./wormUndulation";

/** Three 0.15 mm links under a 0.9 mm serpenoid wave at 2 Hz. */
const WAVE: AutoMovieMotionInvertebrate.IWormUndulation = {
  links: [0.00015, 0.00015, 0.00015],
  wavelength: 0.0009,
  frequency: 2,
  winding: 32,
  phase: 0.625,
};

describe("wormUndulation", () => {
  test("bends the body sideways, reversing half a period later, its head fixed", () => {
    const result = wormUndulation(WAVE);
    assert.ok(result.success);
    const first = result.value.at(0);
    const opposite = result.value.at(0.25);
    assert.deepEqual([first.length, opposite.length], [3, 3]);
    assert.deepEqual(first[0]!.position, { x: 0, y: 0, z: 0 });
    assert.deepEqual(opposite[0]!.position, first[0]!.position);
    // The bend lies in the horizontal plane: no link leaves the ground.
    assert.ok([...first, ...opposite].every(({ position }) => Math.abs(position.y) <= 1e-12));
    assert.ok(first[1]!.position.x > 1e-6);
    assert.ok(opposite[1]!.position.x < -1e-6);
    assert.deepEqual(result.value.at(0), first);
  });

  test("lies straight behind the head with no winding and refuses a negative one", () => {
    const flat = wormUndulation({ ...WAVE, winding: 0 });
    assert.ok(flat.success);
    const tail = flat.value.at(0.125)[2]!.position;
    assert.ok(Math.hypot(tail.x, tail.y, tail.z + 0.0003) <= 1e-12);
    const refused = wormUndulation({ ...WAVE, winding: -0.001 });
    assert.ok(!refused.success);
    const error = refused.errors[0];
    assert.ok(error);
    assert.deepEqual([error.cause, error.axis], ["amplitude", "winding"]);
    assert.ok(error.feasible?.kind === "range");
    assert.equal(error.feasible.minimum, 0);
  });
});
