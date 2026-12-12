import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import {
  AutoMovieEngineMotionSuspension,
  AutoMovieEngineQuaternion,
} from "../index";
import {
  type IAutoMovieMotionSuspension,
  type IAutoMovieVector3,
} from "@automovie/interface";

describe("AutoMovieEngineMotionSuspension.prepare", (): void => {
  /** Prepare a suspension and read its chassis-local offset. */
  function prepare(
    props: IAutoMovieMotionSuspension.IProps,
  ): IAutoMovieMotionSuspension.IPrepared["sample"] {
    const result = AutoMovieEngineMotionSuspension.prepare(props);
    if (!result.success) throw new Error(result.errors[0]!.reason);
    return result.value.sample;
  }

  /**
   * Read chassis-local suspension travel from prepared acceleration histories.
   *
   * Scenarios:
   *
   * 1. Braking starts at an exact break. Underdamped pitch follows the step
   *    response before and after the final knot at two knot spacings.
   * 2. Critical and overdamped pitch follow their respective step responses.
   *    The overdamped quadratic displacement stays resolvable at onset.
   * 3. The heave of a linear vertical ramp combines the exact lag and startup
   *    transient. Reads in either order use only the prepared drive.
   * 4. A zero-width interval holds its settled pose from one drive read.
   *    Positive pitch dives and positive roll tips right in chassis axes.
   * 5. A reversed interval, an invalid knot step, a nonpositive
   *    frequency and negative damping refuse before a drive read.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names each damping regime, event, mode, clock and invalid input.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares the public suspension reader on literal drives and measures returned chassis-local displacements and offset.
   * @evidence contracts/development/testing.md#independent-expectations Step and ramp responses solve the oscillator differential equation with settled initial conditions. The near-break limit comes from the initial second derivative. A basis-vector rotation checks the offset composition.
   */
  test("pitches, rolls and heaves a chassis by its step responses", (): void => {
    const gravity: number = 9.80665;
    const pitch: IAutoMovieMotionSuspension.IRotation = {
      frequency: 1.5,
      damping: 0.4,
      gradient: 2,
    };
    const roll: IAutoMovieMotionSuspension.IRotation = {
      frequency: 1.8,
      damping: 0.5,
      gradient: 5,
    };
    const heave: IAutoMovieMotionSuspension.IHeave = {
      frequency: 1.4,
      damping: 0.3,
    };
    const braking = (t: number): IAutoMovieVector3 => ({
      x: 0,
      y: 0,
      z: t < 1 ? 0 : -6,
    });
    const defaults: IAutoMovieMotionSuspension.IProps = {
      acceleration: braking,
      pitch,
      roll,
      heave,
      start: 0.25,
      end: 2,
      breaks: [1, 1],
    };
    const steady: number = (2 * 6) / gravity;
    const omega: number = 2 * Math.PI * pitch.frequency;
    const zeta: number = pitch.damping;
    const damped: number = omega * Math.sqrt(1 - zeta * zeta);
    for (const step of [1 / 240, 0.37]) {
      const sample = prepare({ ...defaults, step });
      for (const t of [0, 1, 1.5, 3, 1.13, 2, 1.5]) {
        const elapsed: number = Math.max(0, t - 1);
        const expected: number =
          steady *
          (1 -
            Math.exp(-zeta * omega * elapsed) *
              (Math.cos(damped * elapsed) +
                ((zeta * omega) / damped) * Math.sin(damped * elapsed)));
        assert.ok(
          nclose(sample(t).pitch, expected, 1e-9),
          `underdamped brake pitch at ${t} s with step ${step} s`,
        );
      }
    }
    const elapsed: number = 0.2;
    const critical = prepare({ ...defaults, pitch: { ...pitch, damping: 1 } });
    const overdamped = prepare({
      ...defaults,
      pitch: { ...pitch, damping: 1.25 },
    });
    // At damping 1.25 the dimensionless characteristic roots are −1/2 and −2.
    assert.ok(
      nclose(
        critical(1 + elapsed).pitch,
        steady * (1 - Math.exp(-omega * elapsed) * (1 + omega * elapsed)),
        1e-9,
      ) &&
        nclose(
          overdamped(1 + elapsed).pitch,
          steady *
            (1 -
              (4 * Math.exp(-0.5 * omega * elapsed) -
                Math.exp(-2 * omega * elapsed)) /
                3),
          1e-9,
        ),
      "critical and overdamped brake pitch",
    );
    const onset: number = 2 ** -30;
    const initialTravel: number = (steady * (omega * onset) ** 2) / 2;
    // The relative cubic correction is 2 * zeta * omega * onset / 3.
    assert.ok(
      nclose(overdamped(1 + onset).pitch, initialTravel, initialTravel * 1e-7),
      "resolve the overdamped quadratic pitch onset",
    );

    const driveTimes: number[] = [];
    const ramp = prepare({
      ...defaults,
      acceleration: (t: number): IAutoMovieVector3 => {
        driveTimes.push(t);
        return { x: 0, y: 2 * (t - 2), z: 0 };
      },
      start: 2,
      end: 4,
      step: 1,
      breaks: [],
    });
    const w: number = 2 * Math.PI * heave.frequency;
    const lag: number = (4 * heave.damping) / w ** 3;
    const rate: number = -2 / w ** 2;
    const decay: number = heave.damping * w;
    const wd: number = w * Math.sqrt(1 - heave.damping ** 2);
    for (const t of [3.3, 2, 2.15, 3, 3.3]) {
      const duration: number = t - 2;
      const expected: number =
        rate * duration +
        lag +
        Math.exp(-decay * duration) *
          (-lag * Math.cos(wd * duration) +
            ((-rate - decay * lag) / wd) * Math.sin(wd * duration));
      const result: IAutoMovieMotionSuspension.ISample = ramp(t);
      assert.ok(
        nclose(result.heave, expected, 1e-12) &&
          vclose(result.offset.translation, { x: 0, y: expected, z: 0 }, 1e-12),
        `heave from a linear vertical drive at ${t} s`,
      );
    }
    assert.deepEqual(
      driveTimes,
      [2.25, 2.75, 3.25, 3.75],
      "two drive reads per interval and none while sampling",
    );

    const instantTimes: number[] = [];
    const instant = prepare({
      ...defaults,
      acceleration: (t: number): IAutoMovieVector3 => {
        instantTimes.push(t);
        return { x: gravity / 5, y: -(w ** 2) / 4, z: -gravity / 2 };
      },
      start: 2,
      end: 2,
    });
    const sine: number = Math.sin(Math.PI / 180);
    const cosine: number = Math.cos(Math.PI / 180);
    for (const t of [3, 1, 2, 3]) {
      const result: IAutoMovieMotionSuspension.ISample = instant(t);
      const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        result.offset.rotation,
        { x: 0, y: 0, z: 1 },
      );
      assert.ok(
        nclose(result.pitch, 1, 1e-12) &&
          nclose(result.roll, 1, 1e-12) &&
          vclose(result.offset.translation, { x: 0, y: 0.25, z: 0 }, 1e-12) &&
          vclose(forward, { x: sine ** 2, y: -sine * cosine, z: cosine }, 1e-12),
        `hold the settled pose at ${t} s`,
      );
    }
    assert.deepEqual(instantTimes, [2], "one drive read at the held second");

    for (const [extra, reason] of [
      [{ start: 3 }, "the interval ends at 2 s before it starts at 3 s"],
      [{ step: 0 }, "the knot step 0 s is not positive"],
      [
        { pitch: { ...pitch, frequency: 0 } },
        "the pitch frequency 0 Hz is not positive",
      ],
      [
        { heave: { ...heave, damping: -0.1 } },
        "the heave damping ratio -0.1 is negative",
      ],
    ] satisfies readonly [Partial<IAutoMovieMotionSuspension.IProps>, string][]) {
      const rejected = AutoMovieEngineMotionSuspension.prepare({
          ...defaults,
          ...extra,
          acceleration: (): never => {
            throw new Error("a refused suspension requested acceleration");
          },
      });
      if (rejected.success) assert.fail(reason);
      assert.deepEqual(rejected.errors.map((error) => error.reason), [reason]);
    }
  });
});
