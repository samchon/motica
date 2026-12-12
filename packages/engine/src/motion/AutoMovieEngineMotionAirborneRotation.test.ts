import { nclose, qclose, throwsError } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieIntegrateAirborneRotation,
  IAutoMovieQuaternion,
  IAutoMovieResolveCenterOfMass,
  IAutoMovieResolvedBones,
  IAutoMovieSkeleton,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineBoneIndex,
  type AutoMovieEngineKinematicsTypes,
  AutoMovieEngineMotionAirborneRotation,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "../index";
import { qunit } from "../internal/test/archetypes/qunit";
import { AIRBORNE_CORE } from "../internal/test/engine/AIRBORNE_CORE";
import { airbornePlaced } from "../internal/test/engine/airbornePlaced";
import {
  AIRBORNE_CORE_END_MASS,
} from "../internal/test/engine/AIRBORNE_CORE_END_MASS";
import { airborneBodyRate } from "../internal/test/engine/airborneBodyRate";
import { airbornePrimitive } from "../internal/test/engine/airbornePrimitive";
import {
  airborneSensitivity,
} from "../internal/test/engine/airborneSensitivity";
import {
  airborneStillHistory,
} from "../internal/test/engine/airborneStillHistory";
import { airborneTuckReach } from "../internal/test/engine/airborneTuckReach";

function admitFlight(
  props: Parameters<typeof AutoMovieEngineMotionAirborneRotation.prepareIntegrate>[0],
) {
  const result = AutoMovieEngineMotionAirborneRotation.prepareIntegrate(props);
  assert.ok(result.success);
  return result.value;
}

/** The identity orientation. */
const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

/** The centre of mass at rest, and the hip's place. */
const ORIGIN: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

/** The span of the flight, in seconds. */
const SPAN: { start: number; end: number } = { start: 0.5, end: 1 };

/** A unit-mass point of moment 2 on a bone. */
function segment(
  bone: AutoMovieHumanoidBone,
): IAutoMovieResolveCenterOfMass.ISegment {
  return {
    bone,
    mass: 1,
    point: ORIGIN,
    inertia: { x: 2, y: 2, z: 2 },
    axes: IDENTITY,
  };
}

/** The two-mass model: a hip at rest and a head at (0, 1, t^3). */
const MODEL: IAutoMovieResolveCenterOfMass.IModel = {
  mass: 2,
  segments: [segment("hips"), segment("head")],
};

const placePair: ReturnType<typeof airbornePlaced> = airbornePlaced([
  "hips",
  "head",
]);

describe("AutoMovieEngineMotionAirborneRotation.prepareHistory", (): void => {
  /**
   * `AutoMovieEngineMotionAirborneRotation.prepareHistory` reads a shape history from
   * posed bones: the body's inertia and its relative angular momentum at any
   * time.
   *
   * Two unit masses, a hip at rest and a head at (0, 1, t^3), have relative
   * angular momentum (3 t^2 / 2, 0, 0): the hip has zero speed, the y offsets are
   * exactly 0.5 from the centre, and the head moves along z at 3 t^2.
   *
   * Scenarios:
   *
   * 1. On the span [0.5, 1] the read at the ends and one DELTA inside them is (1.5
   *    t^2, 0, 0) within DELTA^2 plus rounding (the second order of the stencil),
   *    the transverse components zero within rounding.
   * 2. The read is continuous at the boundary stencil: either side of one DELTA from
   *    each end it differs by at most the analytic rate 6 t times the time
   *    separation, plus rounding.
   * 3. Two thin rings of mass 1 and intrinsic moments (2, 1, 1) at x = -1 and +1,
   *    both turned about X at 0.25 rad/s, have at t = 0.5 the composite moments
   *    (4, 4, 4) (parallel axes add (0, 2, 2)), a unit frame and relative
   *    momentum (1, 0, 0) (2 x 2 x 0.25).
   * 4. Reading times out of order preserves the same physical values.
   * 5. Given the span, a head moving only before take-off or only after touchdown
   *    reads no relative momentum at that end, a non-zero one across it without;
   *    a head moving as sin t reads one-sided as central within DELTA^2 relative
   *    (its momentum is a cosine, |L''| = |L|, and each read errs by under L''
   *    DELTA^2 / 4).
   * 6. Rated cubic motion uses the exact derivative; touchdown falls back to
   *    second-order differencing when its analytic rate is absent.
   * 7. A fixed spherical hip of moment 2 and momentum 2 X turns by one radian
   *    over [2, 3] with two logical boundaries. A missing hip is refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names endpoint and interior momentum stencils, continuity across stencil boundaries, composite ring inertia, repeatability, and clipping to flight time.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the airborne history reader on typed synthetic bone poses and checks both the returned physics and repeated reads out of order. The bounded and unbounded histories distinguish motion before take-off and after landing.
   * @evidence contracts/development/testing.md#independent-expectations A unit mass at (0, 1, t³) and one at the origin give (1.5t², 0, 0) relative momentum. The second-order stencil budget accounts for truncation and floating-point rounding. Two opposite rings give principal moments (4, 4, 4) and (1, 0, 0) spin momentum by parallel axes.
   */
  test("reads the shape history's inertia and relative momentum", (): void => {
    rings();
    rated();
    fixed();
    assert.ok(span(), "the span of the flight");
    const history: IAutoMovieIntegrateAirborneRotation.IHistory =
      AutoMovieEngineMotionAirborneRotation.prepareHistory(MODEL, bones, SPAN);
    const delta: number = AutoMovieEngineMotionAirborneRotation.DELTA;
    const epsilon: number = Number.EPSILON;
    const gamma2: number = (2 * epsilon) / (1 - 2 * epsilon);
    // Rounding of three weighted moments of cubes (see the stencil's error
    // analysis): each is below 2, with relative error 4 gamma2 / delta + 2 eps.
    const rounding: number =
      3 * ((4 * gamma2) / delta + 2 * epsilon) + (4 + 2 + 16) * epsilon;
    const eta: number = delta ** 3;
    let atEnds: boolean = true;
    for (const t of [
      SPAN.start,
      SPAN.start + delta,
      SPAN.end - delta,
      SPAN.end,
    ]) {
      const value: IAutoMovieVector3 = history(t).relative;
      atEnds &&=
        Math.abs(value.x - 1.5 * t * t) <= delta * delta + rounding &&
        Math.hypot(value.y, value.z) <= rounding;
    }
    assert.ok(atEnds, "the cubic head's momentum");
    let continuous: boolean = true;
    for (const t of [SPAN.start + delta, SPAN.end - delta])
      continuous &&=
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(
            history(t + eta).relative,
            history(t - eta).relative,
          ),
        ) <=
        6 * SPAN.end * eta + rounding;
    assert.ok(continuous, "continuity at the boundary stencil");
    const query: number = SPAN.start + delta / 4;
    const first: IAutoMovieIntegrateAirborneRotation.IInstant = history(query);
    const before: readonly number[] = values(first);
    history(SPAN.end);
    const renewed: IAutoMovieIntegrateAirborneRotation.IInstant =
      history(query);
    assert.ok(
      values(renewed).every((value: number, index: number): boolean =>
        nclose(value, before[index]!, rounding),
      ),
      "revisiting an instant preserves its physical values",
    );
  });
});

/** The posed bones at a time, the head's z a cube of it. */
function bones(
  t: number,
): IAutoMovieResolvedBones {
  return placePair([ORIGIN, { x: 0, y: 1, z: t * t * t }]);
}

/** The ten numbers of an instant: moments, frame and relative momentum. */
function values(
  value: IAutoMovieIntegrateAirborneRotation.IInstant,
): readonly number[] {
  return [
    value.inertia.moments.x,
    value.inertia.moments.y,
    value.inertia.moments.z,
    value.inertia.rotation.x,
    value.inertia.rotation.y,
    value.inertia.rotation.z,
    value.inertia.rotation.w,
    value.relative.x,
    value.relative.y,
    value.relative.z,
  ];
}

/** The ring pair of scenario 3. */
function rings(): void {
  const model: IAutoMovieResolveCenterOfMass.IModel = {
    mass: 2,
    segments: (["hips", "head"] as const).map(
      (bone: "hips" | "head"): IAutoMovieResolveCenterOfMass.ISegment => ({
        bone,
        mass: 1,
        point: ORIGIN,
        inertia: { x: 2, y: 1, z: 1 },
        axes: IDENTITY,
      }),
    ),
  };
  const positions: readonly IAutoMovieVector3[] = [
    { x: -1, y: 0, z: 0 },
    { x: 1, y: 0, z: 0 },
  ];
  const turn: (degrees: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 });
  const posed = (t: number): IAutoMovieResolvedBones =>
    placePair(positions, turn((0.25 * t * 180) / Math.PI));
  const history: IAutoMovieIntegrateAirborneRotation.IHistory =
    AutoMovieEngineMotionAirborneRotation.prepareHistory(model, posed, {
      start: 0,
      end: 1,
    });
  const instant: IAutoMovieIntegrateAirborneRotation.IInstant = history(0.5);
  assert.ok(
    AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(instant.inertia.moments, {
        x: 4,
        y: 4,
        z: 4,
      }),
    ) <= 1e-12,
    "the ring pair's composite moments",
  );
  assert.ok(qunit(instant.inertia.rotation), "the ring pair's unit frame");
  assert.ok(
    AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(instant.relative, {
        x: 1,
        y: 0,
        z: 0,
      }),
    ) <= 1e-9,
    "the ring pair's relative momentum",
  );
}

/** Scenario 5: the flight's span bounds the differencing of the shape. */
function span(): boolean {
  const place: ReturnType<typeof airbornePlaced> = airbornePlaced([
    "hips",
    "head",
    "leftFoot",
  ]);
  const foot: IAutoMovieVector3 = { x: 0, y: -0.6, z: 0 };
  const nodding: (
    z: (t: number) => number,
  ) => (
    t: number,
  ) => IAutoMovieResolvedBones =
    (
      z: (t: number) => number,
    ): ((
      t: number,
    ) => IAutoMovieResolvedBones) =>
    (t: number): IAutoMovieResolvedBones =>
      place([ORIGIN, { x: 0, y: 0.6, z: z(t) }, foot]);
  const sides: { start: number; end: number } = { start: 0.5, end: 1 };
  function lag(
    shape: (
      t: number,
    ) => IAutoMovieResolvedBones,
    at: number,
    within?: { start: number; end: number },
  ): IAutoMovieVector3 {
    return AutoMovieEngineMotionAirborneRotation.prepareHistory(
      AIRBORNE_CORE,
      shape,
      within,
    )(at).relative;
  }
  const pushed = nodding((t: number): number => 0.3 * Math.min(0, t - 0.5));
  const landed = nodding((t: number): number => 0.3 * Math.max(0, t - 1));
  let holds: boolean =
    AutoMovieEngineVector3.length(lag(pushed, 0.5)) > 0.1 &&
    AutoMovieEngineVector3.length(lag(pushed, 0.5, sides)) === 0 &&
    AutoMovieEngineVector3.length(lag(landed, 1, sides)) === 0;
  const smooth = nodding((t: number): number => 0.3 * Math.sin(t));
  for (const at of [0.5, 1]) {
    const central: IAutoMovieVector3 = lag(smooth, at);
    holds &&=
      AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(lag(smooth, at, sides), central),
      ) <=
      AutoMovieEngineMotionAirborneRotation.DELTA ** 2 *
        AutoMovieEngineVector3.length(central);
  }
  return holds;
}

/** Check the simultaneous-rate and finite-difference paths on the cubic. */
function rated(): void {
  const history: IAutoMovieIntegrateAirborneRotation.IHistory =
    AutoMovieEngineMotionAirborneRotation.prepareRated(
      MODEL,
      bones,
      (t: number): ReturnType<AutoMovieEngineMotionAirborneRotation.IRates> => {
        if (t === SPAN.end) return undefined;
        const rates: (AutoMovieEngineKinematicsTypes.IAutoMovieEngineKinematicsBoneRate | undefined)[] = [];
        rates[AutoMovieEngineBoneIndex.hips] = { linear: ORIGIN, angular: ORIGIN };
        rates[AutoMovieEngineBoneIndex.head] = {
          linear: { x: 0, y: 0, z: 3 * t * t },
          angular: ORIGIN,
        };
        return rates;
      },
      SPAN,
    );
  const delta: number = AutoMovieEngineMotionAirborneRotation.DELTA;
  assert.ok(
    nclose(history(0.75).relative.x, 1.5 * 0.75 ** 2, 1e-12),
    "rated motion uses the exact derivative",
  );
  assert.ok(
    nclose(history(SPAN.end).relative.x, 1.5 - delta ** 2, 1e-9),
    "rated motion falls back to differencing at touchdown",
  );
}

/** Check constructor-proved constant rotation and both endpoint holds. */
function fixed(): void {
  const model: IAutoMovieResolveCenterOfMass.IModel = {
    mass: 1,
    segments: [segment("hips")],
  };
  const skeleton: IAutoMovieSkeleton = {
    id: "fixed-hip",
    bones: [
      {
        bone: "hips",
        parent: null,
        rest: {
          translation: ORIGIN,
          rotation: IDENTITY,
          scale: { x: 1, y: 1, z: 1 },
        },
        constraint: null,
      },
    ],
  };
  const interval: IAutoMovieIntegrateAirborneRotation.IHistorySpan = {
    start: 2,
    end: 3,
  };
  const source: IAutoMovieResolvedBones = airbornePlaced(["hips"])([ORIGIN]);
  const history: IAutoMovieIntegrateAirborneRotation.IHistory | undefined =
    AutoMovieEngineMotionAirborneRotation.prepareFixed(
      model,
      skeleton,
      source,
      interval,
    );
  if (history === undefined) throw new Error("The fixed hip was refused");
  const flight: IAutoMovieIntegrateAirborneRotation.IFlight =
    admitFlight({
      history,
      ...interval,
      q0: IDENTITY,
      momentum: { x: 2, y: 0, z: 0 },
    });
  assert.equal(flight.knots, 2, "the fixed hip's two logical boundaries");
  assert.ok(
    nclose(AutoMovieEngineVector3.length(history(2.5).relative), 0, 1e-12),
    "the fixed hip has no relative momentum",
  );
  for (const t of [3.1, 2.4, 1.9, 2.4]) {
    const half: number = (Math.min(3, Math.max(2, t)) - 2) / 2;
    assert.ok(
      qclose(
        flight.orientation(t),
        { x: Math.sin(half), y: 0, z: 0, w: Math.cos(half) },
        1e-12,
      ),
      `the fixed hip turns at one radian per second at ${t} s`,
    );
  }
  assert.equal(
    AutoMovieEngineMotionAirborneRotation.prepareFixed(
      model,
      skeleton,
      [],
      interval,
    ),
    undefined,
    "a missing hip is refused",
  );
}

describe("AutoMovieEngineMotionAirborneRotation.prepareIntegrate", (): void => {
  /** Orientation agreement with a closed form, in radians. */
  const ANGLE: number = 1e-6;

  /** Body-rate agreement with a closed form, in rad/s. */
  const RATE: number = 1e-6;

  /** Offset of the centered difference that observes a dense body rate, in s. */
  const OFFSET: number = 1e-5;

  /** Agreement of a hand-derived rate to rounding. */
  const ROUNDING: number = 1e-12;

  /** The identity orientation. */
  const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };


  /** The spherical counterspin of scenario 3. */

  function counterspin(): boolean {
    const instant: IAutoMovieIntegrateAirborneRotation.IInstant = {
      inertia: { moments: { x: 2, y: 2, z: 2 }, rotation: IDENTITY },
      relative: { x: 2, y: 0, z: 0 },
    };
    const momentum: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const rate: IAutoMovieVector3 =
      AutoMovieEngineMotionAirborneRotation.prepareRate(momentum)(instant);
    const flight: IAutoMovieIntegrateAirborneRotation.IFlight =
      admitFlight({
        history: () => instant,
        start: 0,
        end: 1,
        q0: IDENTITY,
        momentum,
        h: 0.25,
        tolerance: { relative: 1e-10, absolute: 1e-10 },
        momentumTolerance: { relative: 0.01, absolute: 0 },
      });
    let holds: boolean =
      rate.x === -1 && rate.y === 0 && rate.z === 0 && 2 * rate.x + 2 === 0;
    for (let step: number = 0; step <= 20; ++step) {
      const t: number = step / 20;
      holds &&=
        AutoMovieEngineQuaternion.angle(flight.orientation(t), {
          x: -Math.sin(t / 2),
          y: 0,
          z: 0,
          w: Math.cos(t / 2),
        }) <= ANGLE;
      if (step === 0 || step === 20) continue;
      holds &&=
        qunit(flight.orientation(t - OFFSET), 1e-12) &&
        qunit(flight.orientation(t + OFFSET), 1e-12);
      const omega: IAutoMovieVector3 = airborneBodyRate(flight, t, OFFSET);
      holds &&= Math.hypot(omega.x + 1, omega.y, omega.z) <= RATE;
    }
    return holds;
  }

  /** The in-place principal frame rewrite of scenario 4. */
  function frames(): boolean {
    let holds: boolean = true;
    for (const adaptive of [false, true]) {
      const frame: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
      let before: number = 0;
      let after: number = 0;
      const flight: IAutoMovieIntegrateAirborneRotation.IFlight =
        admitFlight({
          history: (
            t: number,
          ): IAutoMovieIntegrateAirborneRotation.IInstant => {
            const turned: boolean = t >= 0.5;
            if (turned) ++after;
            else ++before;
            frame.z = turned ? 1 : 0;
            frame.w = turned ? 0 : 1;
            return {
              inertia: { moments: { x: 2, y: 3, z: 4 }, rotation: frame },
              relative: { x: 0, y: 0, z: 0 },
            };
          },
          start: 0,
          end: 1,
          q0: IDENTITY,
          momentum: { x: 2, y: 0, z: 0 },
          variations: [{ x: 1, y: 0, z: 0 }],
          h: 1 / 60,
          ...(adaptive
            ? { tolerance: { relative: 1e-10, absolute: 1e-10 } }
            : {}),
        });
      const completed: number = before + after;
      holds &&= before > 0 && after > 0;
      frame.x = 1;
      frame.y = 0;
      frame.z = 0;
      frame.w = 0;
      for (const index of [10, 0, 7, 3, 9, 1, 5, 2, 8, 4, 6]) {
        const t: number = index / 10;
        const shown: IAutoMovieQuaternion = flight.orientation(t);
        const tangent: IAutoMovieVector3 = flight.variations(t)[0]!;
        holds &&=
          qunit(shown, 1e-12) &&
          qclose(
            shown,
            { x: Math.sin(t / 2), y: 0, z: 0, w: Math.cos(t / 2) },
            1e-12,
          ) &&
          nclose(tangent.x, t / 2, RATE) &&
          nclose(tangent.y, 0, RATE) &&
          nclose(tangent.z, 0, RATE);
      }
      holds &&= before + after === completed;
    }
    return holds;
  }

  /**
   * The rotated-world, mixed-basis, scaled cells of scenario 5, fixed and
   * adaptive.
   */
  function scaled(): boolean {
    const units: readonly IAutoMovieVector3[] = [
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0, z: 1 },
    ];
    const rotateX: (degrees: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle(units[0]!);
    const turned: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 2, z: 3 })(97);
    const mixed: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 2, y: -1, z: 1 })(53);
    let holds: boolean = true;
    for (const world of [IDENTITY, turned])
      for (const basis of [IDENTITY, mixed])
        for (const scale of [1e-3, 1, 1e3])
          for (const adaptive of [false, true]) {
            const columns: IAutoMovieVector3[] = units.map(
              (unit: IAutoMovieVector3): IAutoMovieVector3 =>
                AutoMovieEngineQuaternion.rotateVector(basis, unit),
            );
            const flight: IAutoMovieIntegrateAirborneRotation.IFlight =
              admitFlight({
                history: (): IAutoMovieIntegrateAirborneRotation.IInstant => ({
                  inertia: {
                    moments: { x: 2 * scale, y: 2 * scale, z: 2 * scale },
                    rotation: IDENTITY,
                  },
                  relative: { x: 0, y: 0, z: 0 },
                }),
                start: 0,
                end: 1,
                q0: world,
                momentum: AutoMovieEngineQuaternion.rotateVector(world, {
                  x: 3 * scale,
                  y: 0,
                  z: 0,
                }),
                variations: columns.map(
                  (column: IAutoMovieVector3): IAutoMovieVector3 =>
                    AutoMovieEngineQuaternion.rotateVector(world, column),
                ),
                ...(adaptive
                  ? { tolerance: { relative: 1e-10, absolute: 0 } }
                  : {}),
              });
            for (let step: number = 0; step <= 10; ++step) {
              const t: number = step / 10;
              const angle: number = 1.5 * t;
              const expected: IAutoMovieVector3[] = airborneSensitivity(t);
              holds &&=
                AutoMovieEngineQuaternion.angle(
                  flight.orientation(t),
                  AutoMovieEngineQuaternion.multiply(
                    world,
                    rotateX((angle * 180) / Math.PI),
                  ),
                ) <= ANGLE;
              flight
                .variations(t)
                .forEach((value: IAutoMovieVector3, index: number): void => {
                  const column: IAutoMovieVector3 = columns[index]!;
                  const target: IAutoMovieVector3 = {
                    x:
                      expected[0]!.x * column.x +
                      expected[1]!.x * column.y +
                      expected[2]!.x * column.z,
                    y:
                      expected[0]!.y * column.x +
                      expected[1]!.y * column.y +
                      expected[2]!.y * column.z,
                    z:
                      expected[0]!.z * column.x +
                      expected[1]!.z * column.y +
                      expected[2]!.z * column.z,
                  };
                  holds &&=
                    Math.hypot(
                      scale * value.x - target.x,
                      scale * value.y - target.y,
                      scale * value.z - target.z,
                    ) <= ANGLE;
                });
            }
          }
    return holds;
  }
  /** Scenario 6: constant rate L / I about each principal axis. */
  function principalAxes(): boolean {
    const moments: IAutoMovieVector3 = { x: 1, y: 2, z: 3 };
    const body: IAutoMovieResolveCenterOfMass.IModel = airbornePrimitive([
      { bone: "hips", mass: 1, inertia: moments },
    ]);
    const history: IAutoMovieIntegrateAirborneRotation.IHistory =
      airborneStillHistory(body);
    let holds: boolean = true;
    for (const axis of ["x", "y", "z"] as const) {
      const direction: IAutoMovieVector3 = {
        x: axis === "x" ? 1 : 0,
        y: axis === "y" ? 1 : 0,
        z: axis === "z" ? 1 : 0,
      };
      const rotate: (degrees: number) => IAutoMovieQuaternion =
        AutoMovieEngineQuaternion.prepareAxisAngle(direction);
      const rate: number = 40 / moments[axis];
      const flight: IAutoMovieIntegrateAirborneRotation.IFlight =
        admitFlight({
          history,
          start: 0,
          end: 1,
          q0: IDENTITY,
          momentum: AutoMovieEngineVector3.scale(direction, 40),
        });
      for (let step: number = 0; step <= 20; ++step) {
        const t: number = step / 20;
        holds &&=
          AutoMovieEngineQuaternion.angle(
            flight.orientation(t),
            rotate((rate * t * 180) / Math.PI),
          ) <= ANGLE;
      }
    }
    return holds;
  }

  /** Scenario 7: the rate rises by I_layout / I_tuck after the tuck. */
  function tuck(): boolean {
    const place: ReturnType<typeof airbornePlaced> = airbornePlaced([
      "hips",
      "head",
      "leftFoot",
    ]);
    const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const flight: IAutoMovieIntegrateAirborneRotation.IFlight =
      admitFlight({
        history: AutoMovieEngineMotionAirborneRotation.prepareHistory(
          AIRBORNE_CORE,
          (t: number): IAutoMovieResolvedBones => {
            const radius: number = airborneTuckReach(t);
            return place([
              origin,
              { x: 0, y: radius, z: 0 },
              { x: 0, y: -radius, z: 0 },
            ]);
          },
        ),
        start: 0,
        end: 1,
        q0: IDENTITY,
        momentum: { x: 20, y: 0, z: 0 },
        h: 1 / 120,
      });
    const layout: number = 1.2 + 2 * (0.02 + AIRBORNE_CORE_END_MASS * 0.6 * 0.6);
    const tucked: number =
      1.2 + 2 * (0.02 + AIRBORNE_CORE_END_MASS * 0.25 * 0.25);
    const ratio: number =
      AutoMovieEngineVector3.length(airborneBodyRate(flight, 0.8, 0.01)) /
      AutoMovieEngineVector3.length(airborneBodyRate(flight, 0.2, 0.01)) /
      (layout / tucked);
    return Math.abs(ratio - 1) <= 1e-4;
  }

  /** Scenario 8: the flip of the intermediate axis, momentum conserved. */
  function flip(): boolean {
    const body: IAutoMovieResolveCenterOfMass.IModel = airbornePrimitive([
      { bone: "hips", mass: 1, inertia: { x: 1, y: 2, z: 3 } },
    ]);
    const epsilon: number = 0.01;
    const w: number = 2 * Math.PI;
    const momentum: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      { x: Math.sin(epsilon), y: Math.cos(epsilon), z: 0 },
      2 * w,
    );
    const lambda: number = w * Math.sqrt((1 * 1) / (1 * 3));
    const bound: number = (2 * Math.log(4 / epsilon)) / lambda;
    const flight: IAutoMovieIntegrateAirborneRotation.IFlight =
      admitFlight({
        history: airborneStillHistory(body),
        start: 0,
        end: 3 * bound,
        q0: IDENTITY,
        momentum,
        h: 1 / 240,
      });
    let flipped: number | null = null;
    let returned: boolean = false;
    let drift: number = 0;
    for (let t: number = 0.02; t <= 3 * bound - 0.02; t += 0.01) {
      const q: IAutoMovieQuaternion = flight.orientation(t);
      const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(q, {
        x: 0,
        y: 1,
        z: 0,
      });
      const away: number =
        (Math.acos(Math.max(-1, Math.min(1, axis.y))) * 180) / Math.PI;
      if (flipped === null && away > 90) flipped = t;
      if (flipped !== null && t > flipped && away < 20) returned = true;
      const body: IAutoMovieVector3 = airborneBodyRate(flight, t, 1e-3);
      const world: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(q, {
        x: body.x,
        y: 2 * body.y,
        z: 3 * body.z,
      });
      drift = Math.max(
        drift,
        AutoMovieEngineVector3.length(AutoMovieEngineVector3.subtract(world, momentum)) /
          AutoMovieEngineVector3.length(momentum),
      );
    }
    return flipped !== null && flipped <= bound && returned && drift <= 1e-3;
  }

  /**
   * `AutoMovieEngineMotionAirborneRotation` turns a body by its conserved angular momentum
   * and its shape history, and reads the orientation and its sensitivities by
   * time.
   *
   * Scenarios:
   *
   * 1. A gyrostat of root-frame tensor diag(1, 2, 1) with relative momentum (0, -2,
   *    0) and world momentum (0.01, 0, 0) has the exact motion q(t) = Rx(0.01 t)
   *    Ry(t) and body rate (0.01 cos t, 1, 0.01 sin t): orientations agree within
   *    1e-6 rad at 21 instants, body rates at 19 interior instants, and the
   *    tensor and spin carry the declared world momentum to 1% of 0.01 (I omega +
   *    h is (0.01 cos t, 0, 0.01 sin t), and Ry(t) sends it to 0.01 X).
   * 2. The same tensor and spin queried for world momentum (0.01, 0.002, 0) need the
   *    rate (0.01, 1.001, 0): the cancellation that a relative rate budget would
   *    miss. Completed playback reads the history no more.
   * 3. A spherical gyrostat I = 2 with spin 2 X and zero world momentum counter-
   *    turns exactly at -X, so q(t) = Rx(-t) and the rate query reads exactly
   *    -1.
   * 4. A body of tensor diag(2, 3, 4) and world momentum 2 X whose principal frame
   *    is rewritten in place from identity to Rz(pi) at t = 0.5, the same tensor,
   *    turns by q(t) = Rx(t) with X sensitivity t / 2 at eleven shuffled instants
   *    whether fixed or adaptive, with no reread after completion.
   * 5. The isotropic body I = 2 with world momentum (3, 0, 0), fixed step or 1e-10
   *    adaptive, in a rotated world with mixed momentum directions and inertia
   *    scaled by 1e-3, 1 and 1e3, keeps its orientation (world times Rx(1.5 t))
   *    and its body sensitivities (t / 2, 0, 0), (0, sin 1.5t / 3, (cos 1.5t - 1)
   *    / 3) and (0, (1 - cos 1.5t) / 3, sin 1.5t / 3), scaled inversely.
   * 6. A body of moments (1, 2, 3) with momentum 40 along each principal axis turns
   *    about it at L / I within 1e-6 rad at 21 instants.
   * 7. A three-mass body whose end masses move from 0.6 m to 0.25 m over [0.4, 0.6]
   *    s turns afterwards at the earlier rate times I_layout / I_tuck within 1e-4
   *    relative (momentum conserved).
   * 8. A rigid body of moments (1, 2, 3) with momentum 0.01 rad off the intermediate
   *    axis flips past 90 degrees before 2 ln(4 / eps) / lambda, returns within
   *    20 degrees and keeps its world momentum within 1e-3 (Yeadon 1993 Part I).
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names constant and shape-dependent inertia, relative spin, fixed and adaptive stepping, conserved momentum, sensitivities, and intermediate-axis instability.
   * @evidence contracts/development/testing.md#behavioral-verification Feeds synthetic inertia and momentum histories to the airborne integrator and reads orientation, angular rate, spin sensitivities, and conservation. It also tracks history reads after completion and compares fixed and adaptive playback across equivalent inertia frames.
   * @evidence contracts/development/testing.md#independent-expectations The gyrostat admits Rx(0.01t)Ry(t), and its body rate restores 0.01 X world momentum. Isotropic and principal-axis cases follow rate L/I with analytic sensitivity and inverse inertia scaling. The tuck checks inverse-inertia speedup. The intermediate-axis case uses the instability bound and conservation limits described above.
   */
  test("turns a body by its conserved momentum and shape history", (): void => {
    const spin: IAutoMovieIntegrateAirborneRotation.IInstant = {
      inertia: {
        moments: { x: 1, y: 1, z: 2 },
        rotation: { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
      },
      relative: { x: 0, y: -2, z: 0 },
    };
    let reads: number = 0;
    const flight: IAutoMovieIntegrateAirborneRotation.IFlight =
      admitFlight({
        history: (): IAutoMovieIntegrateAirborneRotation.IInstant => {
          ++reads;
          return spin;
        },
        start: 0,
        end: 1,
        q0: IDENTITY,
        momentum: { x: 0.01, y: 0, z: 0 },
        h: 0.25,
        tolerance: { relative: 1e-10, absolute: 1e-10 },
        momentumTolerance: { relative: 0.01 / (2 + 0.01), absolute: 0 },
      });
    const completed: number = reads;
    let orientations: boolean = true;
    let rates: boolean = true;
    let momentum: boolean = true;
    let observed: number = 0;
    for (let step: number = 0; step <= 20; ++step) {
      const t: number = step / 20;
      const q: IAutoMovieQuaternion = flight.orientation(t);
      const a: number = 0.005 * t;
      const b: number = 0.5 * t;
      orientations &&=
        qunit(q, 1e-12) &&
        AutoMovieEngineQuaternion.angle(q, {
          x: Math.sin(a) * Math.cos(b),
          y: Math.cos(a) * Math.sin(b),
          z: Math.sin(a) * Math.sin(b),
          w: Math.cos(a) * Math.cos(b),
        }) <= ANGLE;
      if (step === 0 || step === 20) continue;
      ++observed;
      orientations &&=
        qunit(flight.orientation(t - OFFSET), 1e-12) &&
        qunit(flight.orientation(t + OFFSET), 1e-12);
      const omega: IAutoMovieVector3 = airborneBodyRate(flight, t, OFFSET);
      rates &&=
        Math.hypot(
          omega.x - 0.01 * Math.cos(t),
          omega.y - 1,
          omega.z - 0.01 * Math.sin(t),
        ) <= RATE;
      const world: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(q, {
        x: omega.x,
        y: 2 * omega.y - 2,
        z: omega.z,
      });
      momentum &&= Math.hypot(world.x - 0.01, world.y, world.z) <= 0.01 * 0.01;
    }
    assert.ok(orientations && observed === 19, "gyrostat orientations");
    assert.ok(rates, "gyrostat body rates");
    assert.ok(momentum, "gyrostat world momentum");
    const needed: IAutoMovieVector3 = AutoMovieEngineMotionAirborneRotation.prepareRate({
      x: 0.01,
      y: 0.002,
      z: 0,
    })(spin);
    assert.ok(
      nclose(needed.x, 0.01, ROUNDING) &&
        nclose(needed.y, 1.001, ROUNDING) &&
        nclose(needed.z, 0, ROUNDING) &&
        reads === completed,
      "the rate that the cancellation needs",
    );
    assert.ok(counterspin(), "counterspin");
    assert.ok(frames(), "a principal frame rewritten in place");
    assert.ok(scaled(), "a rotated world, mixed basis and scale");
    assert.ok(principalAxes(), "a principal axis");
    assert.ok(tuck(), "a tuck raises the rate");
    assert.ok(flip(), "the intermediate axis flips");
  });
});

describe("AutoMovieEngineMotionAirborneRotation.prepareTabulated", (): void => {
  const rotateX: (degrees: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 });


  /** The grid admissions of the tabulated history. */
  function tabulatedGrid(): void {
    const model: IAutoMovieResolveCenterOfMass.IModel = {
      mass: 2,
      segments: (["hips", "head"] as const).map(
        (
          bone: AutoMovieHumanoidBone,
        ): IAutoMovieResolveCenterOfMass.ISegment => ({
          bone,
          mass: 1,
          point: { x: 0, y: 0, z: 0 },
          inertia: { x: 0.5, y: 0.5, z: 0.5 },
          axes: AutoMovieEngineQuaternion.identity(),
        }),
      ),
    };
    const place: ReturnType<typeof airbornePlaced> = airbornePlaced([
      "hips",
      "head",
    ]);
    const pose: IPose = (
      radius: number,
      radians: number,
    ): IAutoMovieResolvedBones => {
      const rotation: IAutoMovieQuaternion = rotateX((radians * 180) / Math.PI);
      return place(
        [
          { x: -radius, y: 0, z: 0 },
          { x: radius, y: 0, z: 0 },
        ],
        rotation,
      );
    };
    const midpoint: IAutoMovieIntegrateAirborneRotation.IInstant =
      AutoMovieEngineMotionAirborneRotation.prepareTabulated(
        model,
        (t: number) => pose(t === 2 ? 2 : 0, 0),
        {
          start: 0,
          end: 2,
          step: 1,
        },
      )(0.5);
    assert.ok(
      Object.values(midpoint.inertia.moments).every(
        (moment: number): boolean => moment > 0,
      ),
      "positive transverse moments",
    );

    const seen: number[] = [];
    function rotating(t: number): ReturnType<IPose> {
      seen.push(t);
      return pose(0, t * t);
    }
    const grid: Required<
      Parameters<typeof AutoMovieEngineMotionAirborneRotation.prepareTabulated>[2]
    > = {
      start: 0,
      end: 1,
      step: 0.25,
      turn: 0.15,
    };
    AutoMovieEngineMotionAirborneRotation.prepareTabulated(model, rotating, grid)(
      0.5,
    );
    seen.sort((a: number, b: number): number => a - b);
    assert.ok(
      seen.length > 5 &&
        seen[0] === 0 &&
        seen[seen.length - 1] === 1 &&
        seen.slice(1).every((time: number, i: number): boolean => {
          const previous: number = seen[i]!;
          return (
            time > previous && time * time - previous * previous <= grid.turn
          );
        }),
      "adjacent sampled turns",
    );

    assert.ok(
      throwsError( () => {
        AutoMovieEngineMotionAirborneRotation.prepareTabulated(model, rotating, {
          ...grid,
          step: Number.MIN_VALUE,
        })(0.5);
      }),
      "too many uniform knots",
    );
    assert.ok(
      throwsError( () => {
        AutoMovieEngineMotionAirborneRotation.prepareTabulated(model, rotating, {
          start: 1,
          end: 1 + Number.EPSILON,
          step: Number.EPSILON / 4,
        })(1);
      }),
      "indistinguishable seconds",
    );
    assert.ok(
      throwsError( () => {
        AutoMovieEngineMotionAirborneRotation.prepareTabulated(model, rotating, {
          ...grid,
          turn: Number.MIN_VALUE,
        })(0.5);
      }),
      "too many knots for requested turn",
    );
  }

  /**
   * The owned two-part pose at the prescribed radius in metres and angle in
   * radians.
   */
  type IPose = (
    radius: number,
    radians: number,
  ) => IAutoMovieResolvedBones;

  /**
   * A flight's shape history tabulated once on uniform knots gives the shape's
   * inertia and relative momentum between its knots without reading the shape
   * again.
   *
   * Two thin rings of mass 1 with intrinsic moments (2, 1, 1) sit on the X axis
   * at x = -r(t) and +r(t), r(t) = 1 + 0.2 sin(2 t) metres, and both spin about X
   * by the angle 0.25 t + 0.1 t^2 radians. The parallel-axis theorem gives the
   * composite tensor diag(4, 2 + 2 r^2, 2 + 2 r^2) kg m^2; the rings move along
   * the line through the centre, so their orbital angular momentum about it is
   * zero, and their spin carries h = 2 * 2 * (0.25 + 0.2 t) = (1 + 0.8 t) X kg
   * m^2/s. The spin's rate is linear in time, so its mean over an interval is its
   * value at the interval's middle and the knots' momenta, their slopes and the
   * cubic between them are exact up to rounding; the tensor's error is the
   * interpolant's, of the fourth order in the step plus the slopes' second-order
   * error times the step.
   *
   * Scenarios:
   *
   * 1. Construction reads the shape once at each of the 121 knots of a one-second span at 1/120 s.
   * 2. At nine interior query times and both ends the principal moments lie within
   *    1e-5 kg m^2 of the closed form and the relative momentum within 1e-6 kg
   *    m^2/s: a nearest-knot answer misses the tensor by up to 8e-3 (half a step
   *    of its rate, 1.9) and a linear interpolant by up to 4e-5 (an eighth of the
   *    squared step of its second derivative, 4.5). No query reads the shape
   *    again. Revisiting a time reproduces the same physical values.
   * 3. A span that is not a whole number of steps is divided into equal intervals no
   *    longer than the step: 0.1 s at 0.03 s reads four intervals' five knots,
   *    all inside the span.
   * 4. With L = 3 X, integrate (3 - (1 + 0.8t))/4 to get 0.5t - 0.1t².
   *    Both histories give the 0.4 radian endpoint within 1e-5 radians.
   * 5. The grid keeps positive transverse inertia, bounded turns between sampled
   *    seconds, and refuses a packed-table overflow, duplicate floating-point
   *    seconds and a turn beyond the table's capacity.
   * 6. A span that does not increase, and a step that is not positive, are refused
   *    at construction.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names eager construction, repeated reads, interpolation, flight agreement and grid refusals.
   * @evidence contracts/development/testing.md#behavioral-verification Builds the public tabulated history from moving ring poses and records reads and returned moments. It compares downstream orientation with a stencil-history flight and separately exercises malformed grids and capacity limits.
   * @evidence contracts/development/testing.md#independent-expectations Parallel axes give diagonal moments (4, 2 + 2r², 2 + 2r²) and ring spin gives (1 + 0.8t) X. Off-knot budgets of 1e-5 for moments and 1e-6 for momentum distinguish nearest-knot reads. A 0.1 s span divided into intervals of at most 0.03 s requires five knots.
   */
  test("tabulates a shape history once on uniform knots", (): void => {
    tabulatedGrid();
    const findings: string[] = [];
    const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const identity: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
    const model: IAutoMovieResolveCenterOfMass.IModel = {
      mass: 2,
      segments: (["hips", "head"] as const).map(
        (bone: "hips" | "head"): IAutoMovieResolveCenterOfMass.ISegment => ({
          bone,
          mass: 1,
          point: zero,
          inertia: { x: 2, y: 1, z: 1 },
          axes: identity,
        }),
      ),
    };
    function radius(t: number): number {
      return 1 + 0.2 * Math.sin(2 * t);
    }
    const place: ReturnType<typeof airbornePlaced> = airbornePlaced([
      "hips",
      "head",
    ]);
    let reads: number = 0;
    const seen: number[] = [];
    function shape(
      t: number,
    ): IAutoMovieResolvedBones {
      reads++;
      seen.push(t);
      const reach: number = radius(t);
      const rotation: IAutoMovieQuaternion = rotateX(
        ((0.25 * t + 0.1 * t * t) * 180) / Math.PI,
      );
      return place(
        [
          { x: -reach, y: 0, z: 0 },
          { x: reach, y: 0, z: 0 },
        ],
        rotation,
      );
    }

    // 1. Build at construction, one read a knot.
    const history: IAutoMovieIntegrateAirborneRotation.IHistory =
      AutoMovieEngineMotionAirborneRotation.prepareTabulated(model, shape, {
        start: 0,
        end: 1,
        step: 1 / 120,
      });
    if (reads !== 121) findings.push("construction must read exactly 121 shapes");
    const first: IAutoMovieIntegrateAirborneRotation.IInstant = history(0.5004);

    // 2. Closed forms off the knots and at the ends.
    const built: number = reads;
    for (const t of [
      0, 0.0031, 0.1234, 0.25004, 0.3771, 0.5004, 0.6219, 0.7493, 0.8762, 0.9979,
      1,
    ]) {
      const instant: IAutoMovieIntegrateAirborneRotation.IInstant = history(t);
      const relative: IAutoMovieVector3 = instant.relative;
      const moments: number[] = [
        instant.inertia.moments.x,
        instant.inertia.moments.y,
        instant.inertia.moments.z,
      ].sort((a: number, b: number): number => a - b);
      const across: number = 2 + 2 * radius(t) ** 2;
      const expected: number[] = [4, across, across].sort(
        (a: number, b: number): number => a - b,
      );
      const off: number = Math.max(
        ...moments.map((m: number, i: number): number =>
          Math.abs(m - expected[i]!),
        ),
      );
      if (!(off <= 1e-5))
        findings.push(
          `at ${t} s the principal moments miss the closed form by ${off}`,
        );
      const missed: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(relative, { x: 1 + 0.8 * t, y: 0, z: 0 }),
      );
      if (!(missed <= 1e-6))
        findings.push(
          `at ${t} s the relative momentum misses (1 + 0.8 t) X by ${missed}`,
        );
    }
    if (reads !== built)
      findings.push(`queries read ${reads - built} more shapes`);
    const again: IAutoMovieIntegrateAirborneRotation.IInstant = history(0.5004);
    if (
      !nclose(again.relative.x, first.relative.x, 1e-12) ||
      !nclose(again.inertia.moments.x, first.inertia.moments.x, 1e-12) ||
      reads !== built
    )
      findings.push("revisiting a second changed its values or read another shape");

    // 3. A fractional number of steps: equal intervals inside the span.
    seen.length = 0;
    AutoMovieEngineMotionAirborneRotation.prepareTabulated(model, shape, {
      start: 2,
      end: 2.1,
      step: 0.03,
    })(2.05);
    if (
      seen.length !== 5 ||
      seen.some((t: number): boolean => t < 2 || t > 2.1) ||
      seen.some(
        (t: number, i: number): boolean => Math.abs(t - (2 + 0.025 * i)) > 1e-12,
      )
    )
      findings.push(`0.1 s at 0.03 s read the knots ${JSON.stringify(seen)}`);

    // 4. The inertia on the momentum axis is always 4 kg m².
    function flown(
      over: IAutoMovieIntegrateAirborneRotation.IHistory,
    ): IAutoMovieQuaternion {
      return admitFlight({
        history: over,
        start: 0,
        end: 1,
        q0: identity,
        momentum: { x: 3, y: 0, z: 0 },
        tolerance: { relative: 1e-10, absolute: 1e-10 },
      }).orientation(1);
    }
    const expected: IAutoMovieQuaternion = {
      x: Math.sin(0.2),
      y: 0,
      z: 0,
      w: Math.cos(0.2),
    };
    const stencil: IAutoMovieIntegrateAirborneRotation.IHistory =
      AutoMovieEngineMotionAirborneRotation.prepareHistory(model, shape, {
        start: 0,
        end: 1,
      });
    const apart: number = Math.max(
      AutoMovieEngineQuaternion.angle(flown(history), expected),
      AutoMovieEngineQuaternion.angle(flown(stencil), expected),
    );
    if (!(apart <= 1e-5))
      findings.push("a flight endpoint misses the closed-form 0.4 radian turn");
    assert.deepEqual(findings, [], "a tabulated shape history");
    assert.ok(
      throwsError((): void => {
        AutoMovieEngineMotionAirborneRotation.prepareTabulated(model, shape, {
          start: 1,
          end: 1,
          step: 0.01,
        });
      }),
      "a span that does not increase is refused",
    );
    assert.ok(
      throwsError((): void => {
        AutoMovieEngineMotionAirborneRotation.prepareTabulated(model, shape, {
          start: 0,
          end: 1,
          step: 0,
        });
      }),
      "a step that is not positive is refused",
    );
  });
});
