import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { AutoMovieEngineMotionWing } from "../index";

/** Unwraps a wing plan for known admissible fixtures. */
function prepare(
  props: AutoMovieEngineMotionWing.IProps,
): AutoMovieEngineMotionWing.IPrepared {
  const result: ReturnType<typeof AutoMovieEngineMotionWing.prepare> =
    AutoMovieEngineMotionWing.prepare(props);
  if (!result.success) throw new Error(result.errors[0]!.fix);
  return result.value;
}

/** Binds the common flyer for the refusal cases. */
function refuse(
  props: AutoMovieEngineMotionWing.IProps,
): (
  change: Partial<AutoMovieEngineMotionWing.IProps>,
  type: AutoMovieEngineMotionWing.RefusalKind,
  axis: string,
) => void {
  return (
    change: Partial<AutoMovieEngineMotionWing.IProps>,
    type: AutoMovieEngineMotionWing.RefusalKind,
    axis: string,
  ): void => {
    const result: ReturnType<typeof AutoMovieEngineMotionWing.prepare> =
      AutoMovieEngineMotionWing.prepare({ ...props, ...change });
    assert.ok(!result.success && result.errors[0]!.cause === type && result.errors[0]!.axis === axis, `${axis} refuses as ${type}`);
  };
}

describe("AutoMovieEngineMotionWing.prepare", (): void => {
  /**
   * Pins wingbeat estimates, stroke timing, and held poses through the engine SDK.
   *
   * Scenarios:
   *
   * 1. Pennycuick's 1990 estimate for the pigeon dimensions in
   *    "The role of wingbeat frequency and amplitude in flight power", table 1.
   * 2. The quarter-period and half-period positions of a 2 Hz harmonic stroke.
   * 3. A horizontal hover stroke and an extended glide at rest.
   * 4. A full beat followed by a pause, sampled across two cycles out of order.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public wing preparation and its returned readers with in-memory inputs.
   * @evidence contracts/development/testing.md#independent-expectations Uses measured pigeon dimensions and checks cosine extrema, quarter beats and the authored duty ratio.
   */
  test("pins wingbeat estimates, stroke timing, and held poses through the engine SDK", (): void => {
    const pigeon: AutoMovieEngineMotionWing.IProps = {
      mass: 0.456,
      span: 0.647,
      area: 0.064,
      mode: "flap",
      amplitude: 80,
      duty: 0.5,
    };
    const estimate: AutoMovieEngineMotionWing.IPrepared = prepare(pigeon);
    assert.ok(nclose(estimate.frequency, 7.476145364244, 1e-10), "the pigeon estimate is in beats per second");

    const flight: AutoMovieEngineMotionWing.IPrepared = prepare({
      ...pigeon,
      frequency: 2,
    });
    assert.ok(nclose(flight.period, 0.5, 1e-12) &&
        nclose(flight.at(-1).elevation, 40, 1e-12) &&
        nclose(flight.at(0.125).elevation, 0, 1e-12) &&
        nclose(flight.at(0.25).elevation, -40, 1e-12) &&
        nclose(flight.turns(0.75), 1.5, 1e-12), "the stroke starts at the top and reaches the bottom halfway through a beat");

    const hover: AutoMovieEngineMotionWing.IPrepared = prepare({
      ...pigeon,
      mode: "hover",
      frequency: 2,
    });
    assert.ok(nclose(hover.at(0).sweep, 40, 1e-12) &&
        nclose(hover.at(0.25).sweep, -40, 1e-12) &&
        nclose(hover.at(0.25).elevation, 0, 1e-12), "hover sweeps horizontally");
    const glide: AutoMovieEngineMotionWing.IPrepared = prepare({
      ...pigeon,
      mode: "glide",
    });
    glide.at(2).fold = 1;
    const gliding: AutoMovieEngineMotionWing.IState = glide.at(1);
    assert.ok(glide.frequency === 0 &&
        glide.period === Infinity &&
        glide.turns(5) === 0 &&
        gliding.fold === 0 &&
        gliding.pitch === 0 &&
        gliding.elevation === 0 &&
        gliding.sweep === 0 &&
        gliding.heave === 0, "a glide holds an extended, neutral pose and accumulates no beats");

    const flapGlide: AutoMovieEngineMotionWing.IPrepared = prepare({
      ...pigeon,
      mode: "flapGlide",
      frequency: 2,
    });
    assert.ok(nclose(flapGlide.period, 1, 1e-12) &&
        nclose(flapGlide.turns(1.25), 1.5, 1e-12) &&
        nclose(flapGlide.turns(0.5), 1, 1e-12) &&
        nclose(flapGlide.turns(0.75), 1, 1e-12) &&
        nclose(flapGlide.at(1.25).elevation, -40, 1e-12) &&
        nclose(flapGlide.at(0.75).elevation, 40, 1e-12) &&
        nclose(flapGlide.at(1).elevation, 40, 1e-12) &&
        nclose(flapGlide.at(0.5).elevation, 40, 1e-12), "a pause holds the positive reversal without counting the pause as a beat");
  });

  /**
   * Pins wing input admission through the engine SDK.
   *
   * Scenarios:
   *
   * 1. A nonpositive size, rate, gravity, density, amplitude or duty refuses.
   * 2. A duty of 1 and amplitude of 180 are admitted at their upper boundaries.
   * 3. Bounding holds the wings folded between beats. Soaring holds spread wings.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public wing preparation for each admission domain.
   * @evidence contracts/development/testing.md#independent-expectations Uses the declared open and closed bounds and checks the refusal's offending axis.
   */
  test("pins wing input admission through the engine SDK", (): void => {
    const props: AutoMovieEngineMotionWing.IProps = {
      mass: 1,
      span: 1,
      area: 1,
      mode: "flapGlide",
      amplitude: 180,
      duty: 1,
    };
    assert.ok(AutoMovieEngineMotionWing.prepare(props).success, "amplitude and duty include their upper boundaries");
    const requireRefusal: ReturnType<typeof refuse> = refuse(props);
    requireRefusal({ mass: 0 }, "size", "mass");
    requireRefusal({ span: 0 }, "size", "span");
    requireRefusal({ area: 0 }, "size", "area");
    requireRefusal({ gravity: 0 }, "frequency", "gravity");
    requireRefusal({ density: 0 }, "frequency", "density");
    requireRefusal({ frequency: 0 }, "frequency", "frequency");
    requireRefusal({ amplitude: 0 }, "amplitude", "amplitude");
    requireRefusal({ amplitude: 181 }, "amplitude", "amplitude");
    requireRefusal({ duty: 0 }, "duty", "duty");
    requireRefusal({ duty: 1.01 }, "duty", "duty");
    requireRefusal({ mode: "flapBound", duty: 0 }, "duty", "duty");
    const bound = AutoMovieEngineMotionWing.prepare({
      ...props,
      mode: "flapBound",
      frequency: 2,
      duty: 0.5,
    });
    assert.ok(bound.success &&
        bound.value.at(0.25).fold === 0 &&
        bound.value.at(0.5).fold === 1 &&
        bound.value.at(0.75).fold === 1 &&
        bound.value.turns(0.75) === 1, "bounding spreads on the downstroke and holds the completed upstroke folded");
    const soar = AutoMovieEngineMotionWing.prepare({ ...props, mode: "soar" });
    assert.ok(soar.success &&
        soar.value.frequency === 0 &&
        soar.value.turns(2) === 0 &&
        soar.value.at(2).fold === 0 &&
        soar.value.at(2).elevation === 0, "soaring holds the wings extended without a stroke");
  });
});
