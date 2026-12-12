
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieMotionInvertebrate } from "../../../legged/AutoMovieMotionInvertebrate";
import { insectWings } from "./insectWings";

/** A 0.3 g insect beating 60-degree strokes at 40 Hz: a beat every 1/40 s. */
const STROKE: AutoMovieMotionInvertebrate.IWings = {
  mass: 0.0003,
  span: 0.05,
  area: 0.001,
  frequency: 40,
  amplitude: 60,
  mode: "flapGlide",
};

describe("insectWings", () => {
  test("beats without a gliding interval unless a duty is given", () => {
    const always = insectWings(STROKE);
    const half = insectWings({ ...STROKE, duty: 0.5 });
    assert.ok(always.success && half.success);
    // A beat and a half by 3/80 s, flapping throughout.
    assert.ok(Math.abs(always.value.turns(0.0375) - 1.5) <= 1e-12);
    assert.ok(Math.abs(always.value.at(0.0125).elevation + 30) <= 1e-12);
    // At half duty the wing holds its upper extreme while it glides.
    assert.ok(Math.abs(half.value.turns(0.0375) - 1) <= 1e-12);
    assert.ok(Math.abs(half.value.at(0.0375).elevation - 30) <= 1e-12);
  });

  test("strokes in elevation for a flap, in sweep for a hover and not at all in a glide", () => {
    for (const { mode, elevation, sweep, turns } of [
      { mode: "flap", elevation: 30, sweep: 0, turns: 1.5 },
      { mode: "hover", elevation: 0, sweep: 30, turns: 1.5 },
      { mode: "glide", elevation: 0, sweep: 0, turns: 0 },
    ] as const) {
      const result = insectWings({ ...STROKE, mode });
      assert.ok(result.success);
      const read = result.value;
      assert.equal(read.frequency, mode === "glide" ? 0 : 40);
      for (const time of [-1, 0]) {
        assert.ok(Math.abs(read.at(time).elevation - elevation) <= 1e-12, `${mode} at ${time} s`);
        assert.ok(Math.abs(read.at(time).sweep - sweep) <= 1e-12, `${mode} at ${time} s`);
      }
      // Half a beat later the wing stands at the opposite extreme.
      assert.ok(Math.abs(read.at(0.0125).elevation + elevation) <= 1e-12, mode);
      assert.ok(Math.abs(read.at(0.0125).sweep + sweep) <= 1e-12, mode);
      assert.ok(Math.abs(read.turns(0.0375) - turns) <= 1e-12, mode);
    }
  });

  test("returns the wing's refusal of an active stroke with no frequency", () => {
    const result = insectWings({ ...STROKE, mode: "flap", frequency: 0 });
    assert.ok(!result.success);
    assert.deepEqual(result.errors.map(({ cause, axis }) => [cause, axis]), [["frequency", "frequency"]]);
  });
});
