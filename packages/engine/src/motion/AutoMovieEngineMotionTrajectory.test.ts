import { nclose, throwsError, vclose } from "@automovie/config";
import { requireTrajectoryValue } from "../internal/test/engine/motion/requireTrajectoryValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieFollowPathMotion,
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieMotion,
  IAutoMovieMotionTrajectoryInterval,
  IAutoMovieQuaternion,
  IAutoMovieRandom,
  IAutoMovieSpeedProfile,
  IAutoMovieSpeedProfileSeconds,
  IAutoMovieTransform,
  IAutoMovieVector3,
  IAutoMovieWarpRoot,
} from "@automovie/interface";

import {
  AutoMovieEngineMath,
  AutoMovieEngineMotionAirborneRotation,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineMotionTrajectory,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRandom,
} from "../index";
import { createValidMotion } from "../internal/test/engine/createValidMotion";
import { dopri5Reference } from "../internal/test/engine/dopri5Reference";
import { rotationLogarithm } from "../internal/test/engine/rotationLogarithm";

function admitTrajectory(
  props: IAutoMovieIntegrateMotionTrajectory.IProps,
): IAutoMovieIntegrateMotionTrajectory.ITrajectory {
  const result = AutoMovieEngineMotionTrajectory.integrateMotionTrajectory(props);
  assert.ok(result.success);
  return result.value;
}

/** The path's ends. */
const START: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

const END: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };

/** The fixed step is fourth order: its global error on these flows at 1/60 s. */
const FIXED_STEP_ERROR: number = 1e-8;

/** The adaptive tolerance asked of the controlled integration. */
const TOLERANCE: IAutoMovieIntegrateMotionTrajectory.ITolerance = {
  relative: 1e-10,
  absolute: 1e-10,
};

/** Error budget of the controlled run, summed over its steps. */
const CONTROLLED_ERROR: number = 1e-7;

/**
 * One DOPRI5 step of the decay is tied to its published coefficients within 64
 * roundings.
 */
const DOPRI5_ROUNDING: number = 64 * Number.EPSILON;

/** The finite-difference offset of the knot body-rate stencil, in seconds. */
const OFFSET: number = 1e-5;

/** Agreement of a stencil body rate with the prescribed one, in rad/s. */
const STENCIL: number = 1e-6;

/** Agreement of a dense read with its closed form. */
const DENSE: number = 1e-8;

/** The top's body rate against its closed form, in rad/s. */
const TOP_RATE: number = 1e-6;

/** The orientation's distance from the unit sphere. */
const UNIT_NORM: number = 1e-12;

/** The torque-free symmetric top: I1 = 1, I3 = 2, axial rate 3. */
const TOP: IAutoMovieIntegrateMotionTrajectory.IProps["f"] = (
  _t: number,
  w: readonly number[],
): IAutoMovieIntegrateMotionTrajectory.IRate => ({
  dx: [-w[1]! * w[2]!, w[0]! * w[2]!, 0],
  w: { x: w[0]!, y: w[1]!, z: w[2]! },
});

/** The rate of x' = -x, whose solution is e^-t. */
const decay: IAutoMovieIntegrateMotionTrajectory.IProps["f"] = (
  _t: number,
  x: readonly number[],
): IAutoMovieIntegrateMotionTrajectory.IRate => ({ dx: [-x[0]!] });

/** The refusal message of one run, or null when it runs. */
function refusal(
  props: Partial<IAutoMovieIntegrateMotionTrajectory.IProps>,
): boolean {
  return throwsError(() =>
    AutoMovieEngineMotionTrajectory.integrateMotionTrajectory({
      f: decay,
      x0: [1],
      start: 0,
      end: 1,
      ...props,
    }),
  );
}

/** Rounding of a few sines and products. */
const ROUNDING: number = 1e-12;

describe("AutoMovieEngineMotionTrajectory.followPathMotion", (): void => {
  /**
   * `followPathMotion` walks a looping gait along a path of distinct waypoints.
   * One whole gait cycle exactly matches the requested speed in this fixture.
   *
   * The gait is the shared valid looping fixture (`createValidMotion`).
   *
   * Scenarios:
   *
   * 1. One metre at one metre a second lasts one second.
   * 2. One waypoint and coincident waypoints are refused.
   * 3. The zero-duration sampling list is nonempty and contains only time zero.
   * 4. Negative timing inputs and arithmetic overflow raise distinct diagnostics.
   * 5. Two one-metre legs preserve the one-second seam and exact arrival.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names path duration, insufficient or stationary paths, the zero-duration sampling check, and invalid path timing.
   * @evidence contracts/development/testing.md#behavioral-verification Calls `followPathMotion` on a looping fixture with a valid path, a one-point path, and coincident waypoints. Independently calls `sampleTimes` for a zero-duration clip. Direct calls also check per-input and derived-clock refusals.
   * @evidence contracts/development/testing.md#independent-expectations One metre divided by one metre per second is one second. The degenerate paths have no travel direction. At zero duration the returned sampling list must be nonempty and every instant must equal zero. An X span of 1.6e308 m divided by 0.375 m/s and 1e308 s rounds to four cycles, whose full duration exceeds the finite numeric range.
   */
  test("`followPathMotion` walks a looping gait along a path of distinct waypoints", (): void => {
    const props: IAutoMovieFollowPathMotion.IProps = {
      id: "path",
      gait: { ...createValidMotion(), loop: "repeat" },
      waypoints: [START, END],
      speed: 1,
    };
    const bake = AutoMovieEngineMotionTrajectory.followPathMotion;
    function walk(
      waypoints: IAutoMovieVector3[],
    ): ReturnType<typeof AutoMovieEngineMotionTrajectory.followPathMotion> {
      return bake({ ...props, waypoints });
    }

    // 1. Length over speed.
    assert.ok(
      nclose(requireTrajectoryValue(walk([START, END])).motion.duration, 1),
      "one metre at one metre a second",
    );
    const corner = requireTrajectoryValue(bake({
      ...props,
      waypoints: [START, END, { x: 1, y: 0, z: 1 }],
      turnWindow: 0,
    }));
    assert.deepEqual(
      corner.motion.keyframes.map(({ time }): number => time),
      [0, 1, 2],
      "the second cycle shares the first cycle's terminal key",
    );
    assert.ok(
      corner.cycles === 2 &&
        vclose(corner.frames[1]!.position, END, 1e-12) &&
        vclose(corner.frames[1]!.tangent, { x: 1, y: 0, z: 0 }, 1e-12) &&
        vclose(corner.frames[2]!.position, { x: 1, y: 0, z: 1 }, 1e-12) &&
        vclose(corner.frames[2]!.tangent, { x: 0, y: 0, z: 1 }, 1e-12),
      "arrives at the corner at one second and faces along the final leg",
    );

    // 2. Refusals.
    for (const path of [[START], [START, START]]) {
      const refused = walk(path);
      assert.equal(refused.success, false, "no path without two distinct waypoints");
      assert.equal(refused.value, null);
    }
    const partial = walk([START, END, END]);
    assert.equal(partial.success, false);
    assert(partial.value !== null);
    assert.equal(partial.value.length, 1);
    assert(vclose(partial.value.frames.at(-1)!.position, END, 1e-12));

    function refuses(result: ReturnType<typeof bake>, reason: string): boolean {
      return !result.success && result.errors[0]?.reason.includes(reason) === true;
    }

    for (const invalid of [-Infinity, -1]) {
      assert.ok(
        refuses(bake({ ...props, speed: invalid }), "path speed") &&
          refuses(
            bake({ ...props, gait: { ...props.gait, duration: invalid } }),
            "path gait duration",
          ) &&
          refuses(
            bake({ ...props, turnWindow: invalid }),
            "path turn window",
          ),
        `independent path parameters refuse ${invalid}`,
      );
    }
    const fast = requireTrajectoryValue(bake({ ...props, speed: Number.MAX_VALUE, turnWindow: 0 }));
    assert.ok(
      fast.cycles === 1 && fast.motion.duration === 1,
      "a finite requested pace and zero corner blend permit a one-cycle walk",
    );
    assert.ok(
      refuses(
        bake({
            ...props,
            speed: 0.375,
            gait: { ...props.gait, duration: 1e308 },
            waypoints: [START, { x: 1.6e308, y: 0, z: 0 }],
          }),
        "path duration overflows",
      ),
      "finite authored inputs cannot produce an infinite baked duration",
    );

    // 3. An instant.
    assert.deepEqual(
      AutoMovieEngineMotionSampling.prepareWindowSampleTimes(3.125, 3.125, 24),
      [3.125],
      "an instant on a placed clock produces exactly its authored second",
    );
  });
});

describe("AutoMovieEngineMotionTrajectory.integrateMotionTrajectory", (): void => {
  /**
   * `integrateMotionTrajectory` solves x' = f(t, x) and reads the solution at any
   * time.
   *
   * Scenarios:
   *
   * 1. A constant rate x' = 1 from 0 is x = t: 2 at t = 2.
   * 2. X' = -x from 1 is e^-t: e^-1 at t = 1, within the fixed step's error.
   * 3. The oscillator x' = v, v' = -x from (1, 0) is (cos t, -sin t): at t = 1 it is
   *    (cos 1, -sin 1).
   * 4. Under an adaptive tolerance the decay reaches e^-2 at t = 2 on fewer knots
   *    than the fixed grid.
   * 5. The torque-free symmetric top (I1 = 1, I3 = 2, axial rate 3) has body rate
   *    (0.5 cos 3t, 0.5 sin 3t), precessing at (I3 - I1) / I1 times its axial
   *    rate, and its orientation stays a unit quaternion and turns.
   * 6. Halving the step from 0.2 to 0.1 to 0.05 changes the value at 2 by 16 times
   *    as much the first time: the ratio lies between 12 and 20, a fourth order
   *    method.
   * 7. A pulse of width 0.02 s at t = 1 draws steps under a tenth of the shortest
   *    step away from it.
   * 8. One step of 0.4 s or 0.2 s, read at its end and its middle, equals the
   *    published DOPRI5 step and dense output within 64 roundings, and the
   *    observed orders of the halving are 6 at the end and 5 at the middle.
   * 9. Both extensions read the cubic vector and constant body rate at clamped
   *    seconds. Editing returned vectors and quaternions leaves later reads intact.
   * 10. The orientation with body rate (2 cos 3t, 3, 2 sin 3t) keeps that rate on
   *     both sides of each interior knot, read by one-sided stencils of offset
   *     1e-5 s.
   * 11. A matrix state `X' = t^5 E01` from the identity is `I + T^6 E01 / 6`. The
   *     test checks its off-diagonal entry at scales 1, 1e-3, and 1e3 using a
   *     relative integration tolerance of 1e-10. Error blocks must partition the
   *     state.
   * 12. A tolerance of 1e-290 against a rate that differs at every second is refused
   *     after the step maximum, and a fixed step of the least positive double
   *     over one second is refused before any reading.
   * 13. A failure of the inner integration (a time-resolution failure, under any
   *     error scope) thrown through a history read of an outer airborne
   *     integration under any outer scope reaches the caller as the same failure
   *     object with its descriptors unchanged, after the two reads.
   * 14. An interval that does not run forward, a non-positive step, a rate of the
   *     wrong length and a zero tolerance are refused.
   * 15. A quadratic body-axis rate gives a cubic turn from a nonidentity
   *     orientation, including inside the shortened final step.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the fixed, adaptive, and dense integrator cases, their analytic signals, state ownership, and failure behavior.
   * @evidence contracts/development/testing.md#behavioral-verification Calls `integrateMotionTrajectory` with typed rate functions, then examines state, orientation, step grids, and dense reads. It tests malformed inputs, bounded work for sub-resolution requests, and identity preservation when a nested integration failure propagates through airborne integration.
   * @evidence contracts/development/testing.md#independent-expectations The ramp, exponential decay, oscillator, polynomial dense state, and t⁵ matrix entry have analytic results. Halving the fixed step should give an error ratio near 16, while the published DOPRI5 step and dense polynomials predict local orders 6 and 5. Pulse and quaternion stencil checks constrain step placement and continuity separately. Integrating the quadratic body rate and composing an axis-angle turn gives the fixed quaternion components directly.
   */
  test("`integrateMotionTrajectory` solves x' = f(t, x) and reads the solution at any time", (): void => {
    const ramp: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
      admitTrajectory({
        f: (): IAutoMovieIntegrateMotionTrajectory.IRate => ({ dx: [1] }),
        x0: [0],
        start: 0,
        end: 2,
      });
    assert.ok(nclose(ramp.at(2).x[0]!, 2, FIXED_STEP_ERROR), "a ramp");
    const fixed: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
      admitTrajectory({
        f: decay,
        x0: [1],
        start: 0,
        end: 2,
      });
    assert.ok(
      nclose(fixed.at(1).x[0]!, Math.exp(-1), FIXED_STEP_ERROR),
      "decay",
    );
    const spring: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
      admitTrajectory({
        f: (
          _t: number,
          x: readonly number[],
        ): IAutoMovieIntegrateMotionTrajectory.IRate => ({
          dx: [x[1]!, -x[0]!],
        }),
        x0: [1, 0],
        start: 0,
        end: 2,
      });
    const state: number[] = spring.at(1).x;
    assert.ok(
      nclose(state[0]!, Math.cos(1), FIXED_STEP_ERROR) &&
        nclose(state[1]!, -Math.sin(1), FIXED_STEP_ERROR),
      "the oscillator",
    );
    const controlled: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
      admitTrajectory({
        f: decay,
        x0: [1],
        start: 0,
        end: 2,
        tolerance: TOLERANCE,
      });
    assert.ok(
      nclose(controlled.at(2).x[0]!, Math.exp(-2), CONTROLLED_ERROR) &&
        controlled.knots < fixed.knots,
      "an adaptive run",
    );
    assert.ok(refusal({ start: 1, end: 0 }), "backward interval");
    assert.ok(refusal({ h: 0 }), "a zero step");
    assert.ok(
      refusal({
        f: (): IAutoMovieIntegrateMotionTrajectory.IRate => ({ dx: [0, 0] }),
      }),
      "a rate of the wrong length",
    );
    assert.ok(
      refusal({ tolerance: { relative: 0, absolute: 0 } }),
      "a zero tolerance",
    );
    const top: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
      admitTrajectory({
        f: TOP,
        x0: [0.5, 0, 3],
        q0: { x: 0, y: 0, z: 0, w: 1 },
        start: 0,
        end: 2,
      });
    let topAgrees: boolean = true;
    for (let step: number = 0; step <= 20; ++step) {
      const t: number = step / 10;
      const state: IAutoMovieIntegrateMotionTrajectory.IState = top.at(t);
      topAgrees &&=
        nclose(state.x[0]!, 0.5 * Math.cos(3 * t), TOP_RATE) &&
        nclose(state.x[1]!, 0.5 * Math.sin(3 * t), TOP_RATE) &&
        nclose(
          Math.hypot(state.q!.x, state.q!.y, state.q!.z, state.q!.w),
          1,
          UNIT_NORM,
        );
    }
    assert.ok(
      topAgrees &&
        AutoMovieEngineQuaternion.angle(top.at(0).q!, top.at(2).q!) > 0,
      "the top precesses and stays unit",
    );
    function at2(h: number): number {
      return admitTrajectory({
        f: decay,
        x0: [1],
        start: 0,
        end: 2,
        h,
      }).at(2).x[0]!;
    }
    const middle: number = at2(0.1);
    const ratio: number = (at2(0.2) - middle) / (middle - at2(0.05));
    assert.ok(ratio > 12 && ratio < 20, "fourth order");
    const pulsed: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
      admitTrajectory({
        f: (
          t: number,
          x: readonly number[],
        ): IAutoMovieIntegrateMotionTrajectory.IRate => ({
          dx: [-x[0]! + 50 * Math.exp(-(((t - 1) / 0.02) ** 2))],
        }),
        x0: [1],
        start: 0,
        end: 2,
        tolerance: { relative: 1e-8, absolute: 1e-8 },
      });
    const spans: [number, number][] = pulsed.times
      .slice(1)
      .map((t: number, index: number): [number, number] => [
        pulsed.times[index]!,
        t - pulsed.times[index]!,
      ]);
    const near: number = Math.min(
      ...spans
        .filter(
          ([start]: [number, number]): boolean => Math.abs(start - 1) < 0.05,
        )
        .map(([, span]: [number, number]): number => span),
    );
    const far: number = Math.min(
      ...spans
        .filter(
          ([start]: [number, number]): boolean => start < 0.5 || start > 1.5,
        )
        .map(([, span]: [number, number]): number => span)
        .slice(1, -1),
    );
    assert.ok(near < far / 10, "steps follow the pulse");
    function once(h: number): IAutoMovieIntegrateMotionTrajectory.ITrajectory {
      return admitTrajectory({
        f: decay,
        x0: [1],
        start: 0,
        end: h,
        h,
        tolerance: { relative: 0, absolute: 1 },
      });
    }
    const coarse: IAutoMovieIntegrateMotionTrajectory.ITrajectory = once(0.4);
    const fine: IAutoMovieIntegrateMotionTrajectory.ITrajectory = once(0.2);
    let published: boolean = coarse.knots === 2;
    for (const trajectory of [coarse, fine])
      for (const ratio of [1, 0.5])
        published &&= nclose(
          trajectory.at(ratio * trajectory.h).x[0]!,
          dopri5Reference(trajectory.h, ratio),
          DOPRI5_ROUNDING,
        );
    assert.ok(published, "the published DOPRI5 step");
    function order(ratio: number): number {
      const coarseTime: number = coarse.h * ratio;
      const fineTime: number = fine.h * ratio;
      return Math.round(
        Math.log2(
          Math.abs(coarse.at(coarseTime).x[0]! - Math.exp(-coarseTime)) /
            Math.abs(fine.at(fineTime).x[0]! - Math.exp(-fineTime)),
        ),
      );
    }
    assert.deepEqual([order(1), order(0.5)], [6, 5], "observed orders");
    let owned: boolean = true;
    for (const tolerance of [undefined, { relative: 0, absolute: 1 }]) {
      const dense: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
        admitTrajectory({
          f: (
            t: number,
            x: readonly number[],
          ): IAutoMovieIntegrateMotionTrajectory.IRate => ({
            dx: [x[1]!, 6 * t],
            w: { x: 0, y: 0, z: 1 },
          }),
          x0: [2, -3],
          q0: AutoMovieEngineQuaternion.identity(),
          start: 0,
          end: 1,
          h: 0.2,
          tolerance,
        });
      for (const t of [1.2, 0.375, -1, 0.375]) {
        const time: number = Math.max(0, Math.min(1, t));
        const written: IAutoMovieIntegrateMotionTrajectory.IState = dense.at(t);
        written.x[0] = Infinity;
        written.q!.z = Infinity;
        dense.orientation!(t)!.w = Infinity;
        const read: IAutoMovieIntegrateMotionTrajectory.IState = dense.at(t);
        const orientation: IAutoMovieQuaternion = dense.orientation!(t)!;
        owned &&=
          nclose(read.x[0]!, 2 - 3 * time + time ** 3, DENSE) &&
          nclose(read.x[1]!, -3 + 3 * time * time, DENSE) &&
          [read.q!, orientation].every(
            (q: IAutoMovieQuaternion): boolean =>
              nclose(q.x, 0, DENSE) &&
              nclose(q.y, 0, DENSE) &&
              nclose(q.z, Math.sin(time / 2), DENSE) &&
              nclose(q.w, Math.cos(time / 2), DENSE),
          );
      }
    }
    assert.ok(owned, "owned dense reads");
    const bodyTurn: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
      admitTrajectory({
        f: (t: number): IAutoMovieIntegrateMotionTrajectory.IRate => {
          const s: number = t - 0.5;
          return { dx: [], w: { x: 0, y: 0, z: 2 - 4 * s + 6 * s ** 2 } };
        },
        x0: [],
        q0: { x: 0.6, y: 0, z: 0, w: 0.8 },
        start: 0.5,
        end: 0.875,
        h: 0.25,
      });
    assert.ok(
      [0.859375, 0, 0.6875, 0.75, 1, 0.796875, 0.859375].every(
        (t: number): boolean => {
          const s: number = Math.max(0, Math.min(0.375, t - 0.5));
          const half: number = s - s ** 2 + s ** 3;
          const sin: number = Math.sin(half);
          const cos: number = Math.cos(half);
          const state: IAutoMovieIntegrateMotionTrajectory.IState =
            bodyTurn.at(t);
          return (
            state.x.length === 0 &&
            [state.q!, bodyTurn.orientation!(t)!].every(
              (q: IAutoMovieQuaternion): boolean =>
                nclose(q.x, 0.6 * cos, UNIT_NORM) &&
                nclose(q.y, -0.6 * sin, UNIT_NORM) &&
                nclose(q.z, 0.8 * sin, UNIT_NORM) &&
                nclose(q.w, 0.8 * cos, UNIT_NORM),
            )
          );
        },
      ),
      "the fixed body turn reads its cubic on both step lengths",
    );
    const spin: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
      admitTrajectory({
        f: (t: number): IAutoMovieIntegrateMotionTrajectory.IRate => ({
          dx: [],
          w: {
            x: 2 * Math.cos(3 * t),
            y: 3,
            z: 2 * Math.sin(3 * t),
          },
        }),
        x0: [],
        q0: { x: 0, y: 0, z: 0, w: 1 },
        start: 0,
        end: 1,
        h: 0.25,
      });
    function quaternionAt(t: number): IAutoMovieQuaternion {
      return spin.at(t).q!;
    }
    let stencilHolds: boolean = spin.times.length > 2;
    for (let index: number = 1; index + 1 < spin.times.length; ++index) {
      const knot: number = spin.times[index]!;
      const origin: IAutoMovieQuaternion = quaternionAt(knot);
      for (const direction of [-1, 1]) {
        const near: IAutoMovieVector3 = rotationLogarithm(
          origin,
          quaternionAt(knot + direction * OFFSET),
        );
        const far: IAutoMovieVector3 = rotationLogarithm(
          origin,
          quaternionAt(knot + direction * 2 * OFFSET),
        );
        stencilHolds &&=
          nclose(
            (direction * (4 * near.x - far.x)) / (2 * OFFSET),
            2 * Math.cos(3 * knot),
            STENCIL,
          ) &&
          nclose((direction * (4 * near.y - far.y)) / (2 * OFFSET), 3, STENCIL) &&
          nclose(
            (direction * (4 * near.z - far.z)) / (2 * OFFSET),
            2 * Math.sin(3 * knot),
            STENCIL,
          );
      }
    }
    assert.ok(stencilHolds, "body rate on both sides of each knot");
    let matrixHolds: boolean = true;
    for (const scale of [1, 1e-3, 1e3]) {
      const matrix: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
        admitTrajectory({
          f: (t: number): IAutoMovieIntegrateMotionTrajectory.IRate => ({
            dx: [0, scale * t ** 5, 0, 0, 0, 0, 0, 0, 0],
          }),
          x0: [scale, 0, 0, 0, scale, 0, 0, 0, scale],
          start: 0,
          end: 1,
          tolerance: { relative: 1e-10, absolute: 0, blocks: [9] },
        });
      matrixHolds &&= nclose(matrix.at(1).x[1]! / scale, 1 / 6, TOP_RATE);
    }
    assert.ok(matrixHolds, "a matrix state at any scale");
    assert.ok(
      [[0], [1.5], [8], []].every((blocks: number[]): boolean =>
        refusal({
          x0: [0, 0, 0, 0, 0, 0, 0, 0, 0],
          tolerance: { relative: 1e-10, absolute: 0, blocks },
        }),
      ),
      "error blocks that do not partition the state",
    );
    let readings: number = 0;
    const bits: Float64Array = new Float64Array(1);
    const words: Uint32Array = new Uint32Array(bits.buffer);
    function noise(t: number): number {
      bits[0] = t;
      let hash: number = Math.imul(words[0]! ^ 0x9e3779b9, 0x85ebca6b);
      hash = Math.imul(hash ^ words[1]! ^ (hash >>> 13), 0xc2b2ae35);
      hash ^= hash >>> 16;
      return (hash >>> 0) / 4294967296;
    }
    const exhausted = AutoMovieEngineMotionTrajectory.integrateMotionTrajectory({
        start: 0,
        end: 1,
        f: (t: number): IAutoMovieIntegrateMotionTrajectory.IRate => {
          ++readings;
          return { dx: [noise(t)] };
        },
        x0: [0],
        tolerance: { relative: 0, absolute: 1e-290 },
    });
    assert.ok(!exhausted.success && readings <= 7 * 100001 + 1,
      "a tolerance below roundoff stops within the same step budget");
    assert.equal(exhausted.errors[0]!.time, exhausted.value.end);
    let fixedReadings: number = 0;
    assert.ok(
      refusal({
        f: (): IAutoMovieIntegrateMotionTrajectory.IRate => {
          ++fixedReadings;
          return { dx: [1] };
        },
        h: Number.MIN_VALUE,
      }) && fixedReadings === 0,
      "a subnormal step is refused before reading",
    );
    const unresolved = AutoMovieEngineMotionTrajectory.integrateMotionTrajectory({
      f: (): IAutoMovieIntegrateMotionTrajectory.IRate => ({ dx: [1] }),
      x0: [0],
      start: 1,
      end: 2,
      h: Number.MIN_VALUE,
      tolerance: { absolute: 1e-9, relative: 0 },
    });
    assert.ok(!unresolved.success);
    assert.equal(unresolved.errors[0]!.kind, "step-resolution");
    assert.deepEqual(unresolved.value.times, [1]);
    assert.deepEqual(unresolved.value.at(0).x, [0]);

    const partial = AutoMovieEngineMotionTrajectory.integrateMotionTrajectory({
      f: () => ({ dx: [1], w: { x: 0, y: 0, z: 0 } }),
      x0: [0],
      q0: AutoMovieEngineQuaternion.identity(),
      start: 0,
      end: 1,
      h: 0.25,
      tolerance: { absolute: 1e-9, relative: 0 },
      rotationDefect: (time) => time <= 0.25 ? 0 : Infinity,
    });
    assert.ok(!partial.success);
    assert.ok(partial.value.end >= 0.25 && partial.value.end < 1);
    assert.ok(nclose(partial.value.at(0.25).x[0]!, 0.25, DENSE));
    assert.equal(partial.errors[0]!.time, partial.value.end);

    const foreign = new Error("The caller's airborne history failed");
    const before = Object.getOwnPropertyDescriptors(foreign);
    let reads: number = 0;
    for (const tolerance of [undefined, { absolute: 1e-6, relative: 0 }])
      assert.throws(() => AutoMovieEngineMotionAirborneRotation.prepareIntegrate({
        history: (): never => {
          ++reads;
          throw foreign;
        },
        start: 0,
        end: 1,
        q0: AutoMovieEngineQuaternion.identity(),
        momentum: { x: 1, y: 0, z: 0 },
        tolerance,
      }), (error) => error === foreign);
    assert.equal(reads, 2);
    assert.deepEqual(Object.getOwnPropertyDescriptors(foreign), before);
  });

  /**
   * `integrateMotionTrajectory` ends a fixed-step trajectory at an event's root
   * on its Hermite output, so a stop is found once, in closed form between two
   * knots, instead of by integrating again.
   *
   * Scenarios:
   *
   * 1. A slide starting at 1.5 m/s and braking at 3 m/s², state (x, v), with the
   *    falling event v = 0, ends at t = 0.5 s and x = 0.375 m (the motion is a
   *    quadratic, which RK4 and its cubic Hermite reproduce exactly), and reports
   *    event 0 as `stopped`.
   * 2. A rising-only speed event ignores the falling crossing, and an
   *    unreachable position event leaves the trajectory at its requested end
   *    with no `stopped`.
   */
  test("`integrateMotionTrajectory` ends a fixed-step trajectory at an event's root on its Hermite output, so a stop is found once, in closed form between two knots, instead of by integrating again", (): void => {
    function slide(
      events: readonly IAutoMovieIntegrateMotionTrajectory.IEvent[],
    ): IAutoMovieIntegrateMotionTrajectory.ITrajectory {
      return admitTrajectory({
        f: (
          _t: number,
          x: readonly number[],
        ): IAutoMovieIntegrateMotionTrajectory.IRate => ({
          dx: [x[1]!, -3],
        }),
        x0: [0, 1.5],
        start: 0,
        end: 2,
        h: 0.04,
        events,
      });
    }

    // 1.
    const stopped: IAutoMovieIntegrateMotionTrajectory.ITrajectory = slide([
      {
        g: (_t: number, x: readonly number[]): number => x[1]!,
        direction: "falling",
      },
    ]);
    assert.ok(
      stopped.stopped === 0 &&
        Math.abs(stopped.end - 0.5) <= 1e-9 &&
        Math.abs(stopped.at(stopped.end).x[0]! - 0.375) <= 1e-9,
      "the slide stops at its event",
    );

    // 2.
    const free: IAutoMovieIntegrateMotionTrajectory.ITrajectory = slide([
      {
        g: (_t: number, x: readonly number[]): number => x[1]!,
        direction: "rising",
      },
      {
        g: (_t: number, x: readonly number[]): number => x[0]! - 10,
        direction: "rising",
      },
    ]);
    assert.ok(
      free.stopped === undefined && free.end === 2,
      "a wrong-direction crossing and an unreachable event leave the requested end",
    );
  });

  /**
   * Read retained fixed intervals on their stored knot clock.
   *
   * Scenarios:
   *
   * 1. Just before 1.2 s the prior interval holds. At 1.2 s the next one holds.
   * 2. Exterior queries select the first and event-shortened last intervals.
   * 3. Endpoint states and rates match x = t² and dx/dt = 2t.
   * 4. Repeated reads own their endpoint vectors.
   * 5. Interior samples match a cubic on both regular and shortened intervals.
   * 6. A large linear rate keeps its finite integral between knots.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the exact seam, exterior reads, analytic endpoints, interior cubics, ownership, and large rates.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public trajectory integration and reads interval and state across a decimal knot, an event stop, and a step with a large rate.
   * @evidence contracts/development/testing.md#independent-expectations Uses the authored grid, the event at 1.25 s, and closed forms for the quadratic, the cubic, and the integral of the large linear rate.
   */
  test("read retained fixed intervals on their stored knot clock", (): void => {
    const trajectory: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
      admitTrajectory({
        f: (t: number): IAutoMovieIntegrateMotionTrajectory.IRate => ({
          dx: [2 * t, 2 - 6 * (t - 1) + 12 * (t - 1) ** 2],
        }),
        x0: [1, 1],
        start: 1,
        end: 1.35,
        h: 0.1,
        events: [{ g: (t: number): number => t - 1.25 }],
      });
    const interval: NonNullable<typeof trajectory.interval> =
      trajectory.interval!;
    const knot: number = trajectory.times[2]!;
    const before: IAutoMovieMotionTrajectoryInterval = interval(
      knot - Number.EPSILON,
    );
    const seam: IAutoMovieMotionTrajectoryInterval = interval(knot);
    assert.ok(
      knot === 1.2 &&
        before.end === knot &&
        seam.start === knot &&
        trajectory
          .at(knot)
          .x.every((value: number, index: number): boolean =>
            nclose(value, seam.startState[index]!, 0),
          ),
      "the following interval owns the exact stored knot",
    );

    const first: IAutoMovieMotionTrajectoryInterval = interval(0);
    const last: IAutoMovieMotionTrajectoryInterval = interval(2);
    const terminal: IAutoMovieMotionTrajectoryInterval = interval(trajectory.end);
    assert.ok(
      first.start === 1 &&
        first.end === trajectory.times[1] &&
        trajectory.stopped === 0 &&
        nclose(trajectory.end, 1.25, 1e-12) &&
        last.start === knot &&
        terminal.start === last.start &&
        terminal.end === last.end &&
        last.end === trajectory.end,
      "exterior reads hold the endpoint intervals through the event stop",
    );
    assert.ok(
      [first, before, seam, last].every(
          (data: IAutoMovieMotionTrajectoryInterval): boolean =>
            nclose(data.startState[0]!, data.start ** 2, 1e-12) &&
            nclose(data.endState[0]!, data.end ** 2, 1e-12) &&
            nclose(data.first[0]!, 2 * data.start, 1e-12) &&
            nclose(data.last[0]!, 2 * data.end, 1e-12),
        ) &&
          nclose(trajectory.at(0).x[0]!, 1, 1e-12) &&
          nclose(trajectory.at(knot).x[0]!, 1.2 ** 2, 1e-12) &&
          nclose(trajectory.at(2).x[0]!, 1.25 ** 2, 1e-12),
      "retained states and rates match the quadratic",
    );

    const again: IAutoMovieMotionTrajectoryInterval = interval(knot);
    assert.ok(
      again.startState !== seam.startState &&
        again.endState !== seam.endState &&
        again.first !== seam.first &&
        again.last !== seam.last,
      "interval reads own all endpoint vectors",
    );
    assert.ok(
      [1.03125, 1.1875, 1.21875, 1.234375].every((t: number): boolean => {
        const s: number = t - 1;
        const x: number[] = trajectory.at(t).x;
        return (
          nclose(x[0]!, t ** 2, 1e-12) &&
          nclose(x[1]!, 1 + 2 * s - 3 * s ** 2 + 4 * s ** 3, 1e-12)
        );
      }),
      "the cubic uses the actual elapsed seconds in each interval",
    );

    const speed: number = 6e307;
    const large: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
      admitTrajectory({
        f: (t: number): IAutoMovieIntegrateMotionTrajectory.IRate => ({
          dx: [speed * (1 - t / 2)],
        }),
        x0: [0],
        start: 0,
        end: 4,
        h: 4,
      });
    assert.ok(
      [1, 2, 3].every((t: number): boolean =>
        nclose(large.at(t).x[0]! / speed, t - (t * t) / 4, 1e-12),
      ),
      "finite reads where the unweighted tangent would overflow",
    );
  });
});

describe("AutoMovieEngineMotionTrajectory.prepareWarpRoot", (): void => {
  /**
   * Seeded noise binds its spectrum once, and a root warp reads local seconds.
   *
   * Scenarios:
   *
   * 1. A stream draws i / 8 at index i over 1.25 s at 2 Hz. The eight draws
   *    happen in preparation. At ratios ¼ and ¾, the value is `128 u⁴ (1 − u)⁴ Σ
   *    sin π (f_k u + φ_k)` with (f, φ) = (1.5, 0.25), (2.375, 0.75), (3.25,
   *    1.25), (4.125, 1.75). One term carries `256
   *    u⁴ (1 − u)⁴`.
   * 2. A duration, frequency or term count that is not positive is refused.
   * 3. Four seeds give four distinct values within ±2, a seed repeats exactly, and
   *    the noise is zero at both ends.
   * 4. A warp of (0.3, 0, −0.2) and 30 degrees over 0.5 to 1.5 s: at its end the
   *    root is at (1.3, 0, 1.8) turned 30 degrees, before it unchanged, after it
   *    held, still at both ends; an empty window is refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the prepared spectrum, seed replay, refused inputs and the held root warp.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the noise evaluator with an indexed recording stream, then four seeded streams, and samples the public root warp at and near its boundaries. It checks zero width and invalid spectrum inputs separately.
   * @evidence contracts/development/testing.md#independent-expectations Draw i/8 fixes the four analytic phase and frequency pairs, and the quartic window gives literal expectations at 1/4 and 3/4. The warp adds (0.3, 0, -0.2) to (1, 0, 2) and turns the root 30 degrees. Its minimum-jerk endpoints bound movement near the interval ends.
   */
  test("seeded noise binds its spectrum once, and a root warp reads local seconds", (): void => {
    // 1. The spectrum.
    const draws: number[] = [];
    const stream: IAutoMovieRandom = {
      ...AutoMovieEngineRandom.createRandom(
        AutoMovieEngineRandom.deriveSeed("spectrum"),
      ),
      float(i: number): number {
        draws.push(i);
        return i / 8;
      },
    };
    const reader: (ratio: number) => number =
      AutoMovieEngineMotionSampling.prepareSeededSmoothNoise(stream, 1.25, 2);
    const preparedDraws: number = draws.length;
    const quiet: boolean = [-1, 0, 1, 2].every(
      (ratio: number): boolean => reader(ratio) === 0,
    );
    const terms: readonly (readonly [number, number])[] = [
      [1.5, 0.25],
      [2.375, 0.75],
      [3.25, 1.25],
      [4.125, 1.75],
    ];
    assert.ok(
      quiet &&
        preparedDraws === 8 &&
        [0.25, 0.75, 0.25].every((u: number): boolean =>
          nclose(
            reader(u),
            128 *
              u ** 4 *
              (1 - u) ** 4 *
              terms.reduce(
                (sum: number, [f, phase]: readonly [number, number]): number =>
                  sum + Math.sin(Math.PI * (f * u + phase)),
                0,
              ),
            ROUNDING,
          ),
        ) &&
        draws.join() === "0,1,2,3,4,5,6,7",
      "four indexed frequencies under a quartic window, drawn once",
    );
    const single: (ratio: number) => number =
      AutoMovieEngineMotionSampling.prepareSeededSmoothNoise(stream, 1.25, 2, 1);
    assert.ok(
      nclose(
        single(0.25),
        256 * 0.25 ** 4 * 0.75 ** 4 * Math.sin(Math.PI * (1.5 * 0.25 + 0.25)),
        ROUNDING,
      ) && draws.join() === "0,1,2,3,4,5,6,7,0,1",
      "one term uses the unscaled quartic window",
    );

    // 2. Refusals.
    const bad = [
      [0, 2, 4, "Smooth noise needs a positive duration, frequency and term count"],
      [1, -2, 4, "Smooth noise needs a positive frequency and term count"],
      [1, 2, 0, "Smooth noise needs a positive frequency and term count"],
    ] as const;
    for (const [duration, frequency, count, message] of bad)
      assert.throws(
        () => AutoMovieEngineMotionSampling.prepareSeededSmoothNoise(stream, duration, frequency, count),
        { message },
      );

    // 3. Seeds.
    function prepare(seed: string): (ratio: number) => number {
      return AutoMovieEngineMotionSampling.prepareSeededSmoothNoise(
        AutoMovieEngineRandom.createRandom(
          AutoMovieEngineRandom.deriveSeed(seed, "walker", "walk", "tempo"),
        ),
        0.8,
        3,
      );
    }
    const replay: (ratio: number) => number = prepare("a");
    const samples: number[] = ["a", "b", "c", "d"]
      .map((seed: string): number => prepare(seed)(0.5))
      .sort((a: number, b: number): number => a - b);
    const first: number = replay(0.5);
    assert.ok(
      samples.every(
          (v: number, i: number): boolean =>
            Math.abs(v) <= 2 && (i === 0 || v > samples[i - 1]!),
        ) &&
          replay(0) === 0 &&
          replay(1) === 0 &&
          Object.is(replay(0.5), first) &&
          Object.is(prepare("a")(0.5), first),
      "bounded, distinct, repeatable and zero at the ends",
    );

    // 4. A root warp.
    const root: IAutoMovieTransform = {
      translation: { x: 1, y: 0, z: 2 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
    const warp: IAutoMovieWarpRoot.IWarp = {
      translation: { x: 0.3, y: 0, z: -0.2 },
      yaw: 30,
      start: 0.5,
      end: 1.5,
    };
    const apply: ReturnType<
      typeof AutoMovieEngineMotionTrajectory.prepareWarpRoot
    > = AutoMovieEngineMotionTrajectory.prepareWarpRoot(warp);
    const moved = (t: number): IAutoMovieTransform => apply(root, t);
    const end: IAutoMovieTransform = moved(warp.end);
    const h: number = 1e-5;
    assert.ok(
      nclose(end.translation.x, 1.3, ROUNDING) &&
        nclose(end.translation.z, 1.8, ROUNDING) &&
        nclose(2 * Math.asin(end.rotation.y), Math.PI / 6, ROUNDING) &&
        moved(0).translation.x === 1 &&
        moved(3).translation.x === end.translation.x &&
        Math.abs(moved(warp.start + h).translation.x - 1) / h < 1e-6 &&
        Math.abs(moved(warp.end - h).translation.x - end.translation.x) / h <
          1e-6 &&
        throwsError(
          (): IAutoMovieTransform =>
            AutoMovieEngineMotionTrajectory.prepareWarpRoot({
              ...warp,
              end: warp.start,
            })(root, 1),
          "root warp window moves forward",
        ),
      "a rigid shift and turn, still at the window's ends",
    );
  });
});

describe("AutoMovieEngineMotionTrajectory.locomoteMotion", (): void => {
  /** The travel direction: (3, 0, 4), normalised (0.6, 0, 0.8). */
  const DIRECTION: IAutoMovieVector3 = { x: 3, y: 0, z: 4 };

  /**
   * `locomoteMotion` lays a looping gait along a travel: whole gait cycles at the
   * given speed, the last one closed at the travel's exact end, the root heading
   * along the normalised travel when asked.
   *
   * The gait is the shared valid one-second looping fixture
   * (`createValidMotion`).
   *
   * Scenarios, at 1 m/s along (3, 0, 4):
   *
   * 1. Over 0.2, 0.5 and 3.49 m the clip lasts 0.4, 1 and 3 s, whole cycles of at
   *    most the gait's second, and ends at 0.6 d, 0, 0.8 d, heading along (0.6,
   *    0, 0.8).
   * 2. Without facing the travel the root keeps its rest rotation.
   * 3. A distance, speed or gait duration that is not positive, or a zero direction,
   *    is refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names whole-cycle clip duration, final displacement and heading, unchanged rotation when facing is omitted, and invalid travel inputs.
   * @evidence contracts/development/testing.md#behavioral-verification Calls `locomoteMotion` with a typed one-second looping gait and three distances. It checks the resulting clip duration, gait period, and final root transform, then exercises invalid distance, speed, gait duration, and direction.
   * @evidence contracts/development/testing.md#independent-expectations Normalizing (3, 0, 4) yields (0.6, 0, 0.8), which determines both expected position and forward bearing. Distances 0.2, 0.5, and 3.49 m use the expected duration choices 0.4, 1, and 3 s and periods capped at one second.
   */
  test("lays whole gait cycles along a travel", (): void => {
    const gait: IAutoMovieMotion = { ...createValidMotion(), loop: "repeat" };

    // 1. Whole cycles to the exact end.
    const cases: readonly (readonly [number, number])[] = [
      [0.2, 0.4],
      [0.5, 1],
      [3.49, 3],
    ];
    assert.ok(
      cases.every(([distance, seconds]: readonly [number, number]): boolean => {
        const clip: IAutoMovieMotion =
          requireTrajectoryValue(AutoMovieEngineMotionTrajectory.locomoteMotion(
            "walk",
            gait,
            distance,
            1,
            DIRECTION,
            true,
          ));
        const end: NonNullable<
          IAutoMovieMotion["keyframes"][number]["pose"]["root"]
        > = clip.keyframes.at(-1)!.pose.root!;
        return (
          nclose(clip.duration, seconds) &&
          nclose(clip.gaitCycle!.period, Math.min(seconds, 1)) &&
          vclose(end.translation, {
            x: 0.6 * distance,
            y: 0,
            z: 0.8 * distance,
          }) &&
          vclose(
            AutoMovieEngineQuaternion.rotateVector(end.rotation, {
              x: 0,
              y: 0,
              z: 1,
            }),
            {
              x: 0.6,
              y: 0,
              z: 0.8,
            },
          )
        );
      }),
      "whole cycles closed at the travel's end, heading along it",
    );

    // 2. Not facing the travel.
    assert.deepEqual(
      requireTrajectoryValue(AutoMovieEngineMotionTrajectory.locomoteMotion(
        "walk",
        gait,
        1,
        1,
        DIRECTION,
      )).keyframes.at(-1)!.pose.root!.rotation,
      { x: 0, y: 0, z: 0, w: 1 },
      "the rest rotation without facing",
    );

    // 3. Refusals.
    function walk(
      distance: number,
      speed: number,
      direction: IAutoMovieVector3,
    ): ReturnType<typeof AutoMovieEngineMotionTrajectory.locomoteMotion> {
      return AutoMovieEngineMotionTrajectory.locomoteMotion(
        "walk",
        gait,
        distance,
        speed,
        direction,
      );
    }
    const zero = { x: 0, y: 0, z: 0 };
    for (const value of [0, -1]) {
      const invalid = [
        ["distance", walk(value, 1, DIRECTION)],
        ["speed", walk(1, value, DIRECTION)],
        ["gait.duration", AutoMovieEngineMotionTrajectory.locomoteMotion(
          "walk", { ...gait, duration: value }, 1, 1, DIRECTION,
        )],
      ] as const;
      for (const [path, refusal] of invalid) {
        assert.ok(!refusal.success && refusal.value === null);
        assert.equal(refusal.errors[0]?.path, `$input.${path}`);
        assert.equal(refusal.errors[0]?.value, value);
      }
    }
    const direction = walk(1, 1, zero);
    assert.ok(!direction.success && direction.value === null);
    assert.equal(direction.errors[0]?.path, "$input.direction");
    assert.deepEqual(direction.errors[0]?.value, zero);
  });

  test("travel retains only the keys baked before a regressive clock", () => {
    const source = createValidMotion();
    const opening = { ...source.keyframes[0]!, time: 0 };
    const middle = { ...source.keyframes.at(-1)!, time: 0.5 };
    const regressive = { ...middle, time: 0.25 };
    const velocity = { x: 0, y: 0, z: 2 };
    const bake = (keys: IAutoMovieMotion["keyframes"], cycles: number) =>
      AutoMovieEngineMotionTrajectory.travelMotion(
        "walk", { ...source, keyframes: keys }, cycles, velocity,
      );
    const partial = bake([opening, middle, regressive], 1);
    assert.ok(!partial.success && partial.value !== null);
    assert.equal(partial.value.duration, 0.5);
    assert.deepEqual(partial.value.keyframes.map((key) => key.time), [0, 0.5]);
    assert.equal(partial.errors[0]?.path, "$input.base.keyframes[2].time");
    assert.equal(partial.errors[0]?.value, 0.25);
    const first = bake([opening, { ...opening }], 1);
    assert.ok(!first.success && first.value === null);
    assert.equal(first.errors[0]?.kind, "temporal");
    const fraction = bake([opening, middle], 1.5);
    assert.ok(!fraction.success && fraction.value === null);
    assert.equal(fraction.errors[0]?.path, "$input.cycles");
  });
});

describe("AutoMovieEngineMotionTrajectory.speedProfile", (): void => {
  /**
   * The engine's speed profile lays progress along a path from speed marks at
   * given lengths and at given seconds in closed form, within its rates, with
   * continuous speed, from a flying start and a start second.
   *
   * Scenarios, at 2 m/s squared up and 3 down, from a start at 1 s moving at 2
   * m/s:
   *
   * 1. A 40 m distance stretch to 6 m/s capped at 8: it accelerates for 3 s over 15
   *    m, holds 8 m/s for (40 - 15 - 14/3) / 8 s and brakes for 2/3 s onto 6 m/s
   *    at 40 m; at 2.5 s it has gone 2 times 1.5 plus 1.5 squared metres at 5
   *    m/s.
   * 2. A 3 s seconds stretch from 6 to 0 m/s brakes at 2 m/s squared over 9 m, then
   *    a 2 s seconds stretch at rest holds still, then a 10 m distance stretch
   *    from rest to rest capped at 20 peaks at the square root of 2 L a b over
   *    (a
   *
   *    - B).
   * 3. At 2000 seconds the distance never falls, the speed never changes faster than
   *    the rates nor jumps, and every stretch ends at its mark; `when` returns
   *    the second a distance is first reached, a held distance at its hold's
   *    start.
   * 4. Before its start second the mover is at rest at 0 m; at it, at 0 m and 2 m/s;
   *    after its end, at the end.
   * 5. `reach` gives the square roots of v0 squared minus and plus 2 a L, floored at
   *    rest.
   * 6. A mark beyond reach, a cap below a mark, and a seconds stretch faster than
   *    the rates throw.
   * 7. At a triangular profile's peak, braking owns the exact key, even when
   *    the nominally empty cruise rounds just below it. The inverse still
   *    returns the first arrival at the peak and at a trailing hold.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Lays profiles and samples them; a wrong peak, a stretch that misses its mark, a speed change faster than the rates, a jump, a mover that moves before its start or during a hold, a `when` that does not invert `at`, or an impossible profile laid anyway is caught.
   * @evidence contracts/development/testing.md#independent-expectations Constant-acceleration kinematics worked here: v = v0 + a t, s = v0 t + a t squared over 2, and v squared = v0 squared + 2 a s; the peak of a rest-to-rest stretch where accelerating and braking distances sum to its length.
   * @evidence contracts/development/common.md#meaningful-documentation Distance and timed stretches exercise acceleration, cruise, braking and rest. Dense timing, endpoint behavior, reachable speed and malformed stretch constraints exercise its bounds.
   */
  test("lays progress from speed marks in closed form within its rates", (): void => {
    const findings: string[] = [];
    const profile: IAutoMovieSpeedProfile.IProfile =
      requireTrajectoryValue(AutoMovieEngineMotionTrajectory.speedProfile({
        start: 1,
        speed: 2,
        acceleration: 2,
        deceleration: 3,
        stretches: [
          { kind: "distance", length: 40, speed: 6, cap: 8 },
          { kind: "seconds", duration: 3, speed: 0 },
          { kind: "seconds", duration: 2, speed: 0 },
          { kind: "distance", length: 10, speed: 0, cap: 20 },
        ],
      }));
    function close(a: number, b: number, what: string): void {
      if (!(Math.abs(a - b) <= 1e-9)) findings.push(`${what}: ${a}, not ${b}`);
    }

    // 1. The capped distance stretch.
    const hold: number = (40 - 15 - 14 / 3) / 8;
    const first: number = 1 + 3 + hold + 2 / 3;
    close(profile.stretches[0]!.peak, 8, "the first stretch's peak");
    close(profile.stretches[0]!.end, first, "the first stretch's end");
    close(profile.at(2.5).distance, 2 * 1.5 + 1.5 * 1.5, "distance at 2.5 s");
    close(profile.at(2.5).speed, 5, "speed at 2.5 s");
    close(profile.at(first).distance, 40, "distance at the first mark");
    close(profile.at(first).speed, 6, "speed at the first mark");

    // 2. Braking over seconds, a hold, a peaking stretch.
    close(profile.at(first + 3).distance, 49, "distance after braking 3 s");
    close(profile.at(first + 4).distance, 49, "distance during the hold");
    close(profile.at(first + 4).speed, 0, "speed during the hold");
    const peak: number = Math.sqrt((2 * 10 * 2 * 3) / 5);
    close(profile.stretches[3]!.peak, peak, "the last stretch's peak");
    close(profile.length, 59, "the length");
    close(profile.end, first + 5 + peak / 2 + peak / 3, "the end");

    // 3. Sweep: monotone distance, bounded and continuous speed, inverse.
    const steps: number = 2000;
    const dt: number = (profile.end - profile.start) / steps;
    let before: IAutoMovieSpeedProfile.IState = profile.at(profile.start);
    for (let k: number = 1; k <= steps; k++) {
      const t: number = profile.start + k * dt;
      const now: IAutoMovieSpeedProfile.IState = profile.at(t);
      const rate: number = (now.speed - before.speed) / dt;
      if (now.distance < before.distance - 1e-12)
        findings.push(`the distance falls at ${t} s`);
      if (rate > 2 + 1e-6 || rate < -3 - 1e-6)
        findings.push(`the speed changes at ${rate} m/s squared at ${t} s`);
      if (now.speed > 0.01 && Math.abs(profile.when(now.distance) - t) > 1e-6)
        findings.push(
          `when(${now.distance}) is ${profile.when(now.distance)}, not ${t}`,
        );
      before = now;
    }
    close(
      profile.when(49),
      first + 3,
      "a held distance is reached when the hold begins",
    );
    close(profile.when(-1), profile.start, "before the path");
    close(profile.when(100), profile.end, "beyond the path");

    // 4. Before, at and after.
    if (profile.at(0).distance !== 0 || profile.at(0).speed !== 0)
      findings.push("the mover moves before its start second");
    close(profile.at(1).speed, 2, "the flying start's speed");
    close(profile.at(profile.end + 5).distance, 59, "after the end");

    // 5. Reach.
    const reach: { minimum: number; maximum: number } =
      AutoMovieEngineMotionTrajectory.speedProfileReach(10, 5, 2, 3);
    close(reach.minimum, Math.sqrt(100 - 30), "the least speed reached");
    close(reach.maximum, Math.sqrt(100 + 20), "the greatest speed reached");
    close(
      AutoMovieEngineMotionTrajectory.speedProfileReach(2, 50, 2, 3).minimum,
      0,
      "a stop within reach",
    );

    // 6. Impossible profiles.
    for (const [name, stretches, reason] of [
      [
        "a mark beyond reach",
        [{ kind: "distance", length: 1, speed: 9, cap: 10 }],
        "stretch 0's mark 9 lies outside",
      ],
      [
        "a cap below a mark",
        [{ kind: "distance", length: 50, speed: 9, cap: 8 }],
        "stretch 0's cap 8 is not positive or lies below",
      ],
      [
        "a seconds stretch too fast",
        [{ kind: "seconds", duration: 1, speed: 10 }],
        "stretch 0 speeds up at 10 m/s squared",
      ],
    ] as const) {
      const refusal = AutoMovieEngineMotionTrajectory.speedProfile({
          start: 0,
          speed: 0,
          acceleration: 2,
          deceleration: 3,
          stretches,
      });
      if (refusal.success || !refusal.errors[0]?.reason.startsWith(`speedProfile: ${reason}`))
        findings.push(`${name} is not refused for its reason`);
    }

    const partial = AutoMovieEngineMotionTrajectory.speedProfile({
      start: 2,
      speed: 1,
      stretches: [
        { kind: "seconds", duration: 3, speed: 1 },
        { kind: "seconds", duration: 1, speed: 2 },
      ],
    });
    assert.equal(partial.success, false);
    assert(partial.value !== null);
    assert.equal(partial.value.end, 5);
    assert.equal(partial.value.length, 3);
    assert.equal(partial.value.stretches.length, 1);
    // 7. The zero-length cruise of this triangle rounds backwards by one ulp.
    // Include enough trailing phases to exercise the prepared search.
    const triangle: IAutoMovieSpeedProfile.IProfile =
      requireTrajectoryValue(AutoMovieEngineMotionTrajectory.speedProfile({
        start: 0,
        speed: 0,
        acceleration: 2,
        deceleration: 2,
        stretches: [
          { kind: "distance", length: 1, speed: 0, cap: 2 },
          ...Array.from(
            { length: 12 },
            (): IAutoMovieSpeedProfileSeconds => ({
              kind: "seconds",
              duration: 1,
              speed: 0,
            }),
          ),
        ],
      }));
    const accelerating: IAutoMovieSpeedProfile.IPhase = triangle.phases[0]!;
    const beforePeak: number = AutoMovieEngineMath.adjacentFloat64(
      accelerating.end,
      false,
    );
    if (triangle.at(beforePeak).acceleration !== 2)
      findings.push("acceleration does not hold until the triangular peak");
    if (triangle.at(accelerating.end).acceleration !== -2)
      findings.push("braking does not own the exact triangular peak");
    if (triangle.when(accelerating.to) !== accelerating.end)
      findings.push("the triangular peak does not keep its first arrival");
    if (triangle.when(triangle.length) !== triangle.phases[2]!.end)
      findings.push("the trailing holds do not preserve first arrival");

    assert.deepEqual(
      findings,
      [],
      "a speed profile meets its marks within its rates",
    );
  });
});
