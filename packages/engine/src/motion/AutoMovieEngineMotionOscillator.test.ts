import { nclose, throwsError, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionOscillator } from "@automovie/interface";

import { AutoMovieEngineMotionOscillator } from "../index";

describe("AutoMovieEngineMotionOscillator.preparePair", (): void => {
  /**
   * A damped spring moves both masses and conserves their total momentum.
   *
   * Scenarios:
   * 1. Unequal masses under critical damping preserve their centre's drift and
   *    follow the analytic separation and velocity, even in reverse seek order.
   * 2. An undamped spring from rest separation reaches the declared excursion
   *    bound at a quarter-cycle, then returns to rest separation.
   * 3. A nonpositive mass is refused in preparation.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the two-mass balance, the energy limit and the preparation refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Samples both ends of the public prepared response at unordered times and checks their positions, velocities and total momentum.
   * @evidence contracts/development/testing.md#independent-expectations The expectations use the critical and undamped solutions with a unit angular frequency and the authored 1:3 mass ratio.
   */
  test("a damped spring moves both masses and conserves their total momentum", (): void => {
    const tolerance: number = 1e-12;
    const props: IAutoMovieMotionOscillator.IPair = {
      frequency: 1 / (2 * Math.PI),
      damping: 1,
      restOffset: { x: 2, y: 0, z: 0 },
      first: {
        mass: 1,
        value: { x: 1, y: 2, z: -3 },
        rate: { x: 1, y: -1, z: 0.5 },
      },
      second: {
        mass: 3,
        value: { x: 4, y: 2, z: -3 },
        rate: { x: 3, y: -1, z: 0.5 },
      },
    };
    const pair: IAutoMovieMotionOscillator.IPairResponse =
      AutoMovieEngineMotionOscillator.preparePair(props);
    assert.ok(nclose(pair.extensionBound, Math.sqrt(5), tolerance), "the initial displacement and speed give the energy bound");
    for (const t of [1.2, 0, 2 / 3, 0.2, 1.2]) {
      const { first, second }: IAutoMovieMotionOscillator.IPairSample = pair.at(
        t,
      );
      const error: number = (1 + 3 * t) * Math.exp(-t);
      const relativeRate: number = (2 - 3 * t) * Math.exp(-t);
      const centreX: number = 3.25 + 2.5 * t;
      const separation: number = 2 + error;
      assert.ok(vclose(first.value, { x: centreX - 0.75 * separation, y: 2 - t, z: -3 + t / 2 }, tolerance) &&
          vclose(second.value, { x: centreX + 0.25 * separation, y: 2 - t, z: -3 + t / 2 }, tolerance) &&
          vclose(first.rate, { x: 2.5 - 0.75 * relativeRate, y: -1, z: 0.5 }, tolerance) &&
          vclose(second.rate, { x: 2.5 + 0.25 * relativeRate, y: -1, z: 0.5 }, tolerance), `both masses take their reciprocal displacement and velocity at ${t} s`);
      assert.ok(nclose(first.rate.x + 3 * second.rate.x, 10, tolerance) &&
          nclose(first.value.x + 3 * second.value.x, 13 + 10 * t, tolerance) &&
          Math.abs(second.value.x - first.value.x - 2) <= pair.extensionBound, `the spring leaves total momentum unchanged at ${t} s`);
    }

    const undamped: IAutoMovieMotionOscillator.IPairResponse =
      AutoMovieEngineMotionOscillator.preparePair({
        ...props,
        damping: 0,
        second: { ...props.second, value: { ...props.second.value, x: 3 } },
      });
    const peak: IAutoMovieMotionOscillator.IPairSample = undamped.at(Math.PI / 2);
    const returned: IAutoMovieMotionOscillator.IPairSample = undamped.at(Math.PI);
    assert.ok(nclose(undamped.extensionBound, 2, tolerance) &&
        nclose(peak.second.value.x - peak.first.value.x, 4, tolerance) &&
        nclose(peak.second.rate.x, peak.first.rate.x, tolerance) &&
        nclose(returned.second.value.x - returned.first.value.x, 2, tolerance), "the undamped extension reaches the bound and returns");
    assert.ok(throwsError(
        () =>
          AutoMovieEngineMotionOscillator.preparePair({
            ...props,
            second: { ...props.second, mass: 0 },
          }),
        "both spring masses must be positive",
      ), "a spring end must have positive mass");
  });
});

describe("AutoMovieEngineMotionOscillator.prepareSupport", (): void => {
  /**
   * A loaded spring keeps the actual incoming speed, admits its deepest point,
   * and holds the static compression as time tends to infinity.
   *
   * Scenarios:
   * 1. At 10 rad/s under 10 m/s², the static depth is 0.1 m. A 4 m/s impact
   *    follows the critically damped displacement and derivative, with its
   *    greatest depth at 2/15 s. Reading later and then earlier is repeatable.
   * 2. With zero arrival speed the depth increases towards the static value.
   * 3. A shallow material bottoms out, and a fast release that would need an
   *    attractive normal force refuses even with enough depth.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the touchdown, peak, static load and independent limits.
   * @evidence contracts/development/testing.md#behavioral-verification Reads positions and velocities on the public prepared response, and distinguishes bottoming out from separation.
   * @evidence contracts/development/testing.md#independent-expectations Uses the exact critical oscillator solution under a constant load and its derivative.
   */
  test("a loaded spring keeps the actual incoming speed, admits its deepest point, and holds the static compression as time tends to infinity", (): void => {
    const props: AutoMovieEngineMotionOscillator.ISupport = {
      frequency: 10 / (2 * Math.PI),
      speed: 4,
      acceleration: 10,
      travel: 0.2,
    };
    const result: ReturnType<typeof AutoMovieEngineMotionOscillator.prepareSupport> =
      AutoMovieEngineMotionOscillator.prepareSupport(props);
    assert.ok(result.success, "the sustained, compressive response is admitted");
    if (!result.success) return;

    const peakTime: number = 2 / 15;
    assert.ok(nclose(
      result.value.peak, 0.1 + 0.3 * Math.exp(-4 / 3), 1e-12,
    ) && nclose(result.value.at(peakTime).speed, 0, 1e-12), "the peak is one plus its decaying overshoot");
    for (const t of [0.3, 0, peakTime, 0.1, 0.3]) {
      const sample: AutoMovieEngineMotionOscillator.ISupportSample = result.value.at(t);
      const decayed: number = Math.exp(-10 * t);
      assert.ok(nclose(sample.depth, 0.1 + (3 * t - 0.1) * decayed, 1e-12) &&
        nclose(sample.speed, (4 - 30 * t) * decayed, 1e-12), `critical support at ${t} s`);
    }
    assert.ok(nclose(
      result.value.at(Infinity).depth, 0.1, 1e-12,
    ) && nclose(result.value.at(Infinity).speed, 0, 1e-12), "the long-time state keeps the static load");

    const slow: ReturnType<typeof AutoMovieEngineMotionOscillator.prepareSupport> =
      AutoMovieEngineMotionOscillator.prepareSupport({ ...props, speed: 0 });
    assert.ok(slow.success &&
      nclose(slow.value.peak, 0.1, 1e-12) && nclose(slow.value.at(0.1).depth, 0.1 - 0.2 / Math.E, 1e-12), "a static load settles monotonically from zero speed");
    const shallow: ReturnType<typeof AutoMovieEngineMotionOscillator.prepareSupport> =
      AutoMovieEngineMotionOscillator.prepareSupport({ ...props, travel: 0.15 });
    assert.ok(!shallow.success && shallow.errors[0]?.cause === "travel", "limited material travel refuses");
    const pulls: ReturnType<typeof AutoMovieEngineMotionOscillator.prepareSupport> =
      AutoMovieEngineMotionOscillator.prepareSupport({
        ...props,
        speed: 30,
        travel: 2,
      });
    assert.ok(!pulls.success && pulls.errors[0]?.cause === "separation", "a tensile normal force refuses");
  });
});
