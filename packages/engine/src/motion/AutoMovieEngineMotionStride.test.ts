import { nclose, vclose } from "@automovie/config";
import { requireTrajectoryValue } from "../internal/test/engine/motion/requireTrajectoryValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionCycle,
  IAutoMovieMotionGround,
  IAutoMovieMotionStride,
  IAutoMovieTransform,
  IAutoMovieVector3,
  IAutoMovieWorldGroundSample,
} from "@automovie/interface";

import {
  AutoMovieEngineMotionCycle,
  AutoMovieEngineMotionStride,
  AutoMovieEngineMotionTrajectory,
} from "../index";

/** The clock of an admitted stride fixture. */
function preparedClock(props: IAutoMovieMotionCycle.ITime): IAutoMovieMotionCycle.IPlanned {
  const result = AutoMovieEngineMotionCycle.prepareFromTime(props);
  assert.ok(result.success);
  return result.value;
}

/*
 * A unit-scale frame at a position, turned by a heading about +Y, radians.
 */
function frame(
  x: number,
  y: number,
  z: number,
  heading: number,
): IAutoMovieTransform {
  return {
    translation: { x, y, z },
    rotation: { x: 0, y: Math.sin(heading / 2), z: 0, w: Math.cos(heading / 2) },
    scale: { x: 1, y: 1, z: 1 },
  };
}

/*
 * The plan of an admitted stride.
 */
function planned(
  props: IAutoMovieMotionStride.IProps,
): IAutoMovieMotionStride.IPlan {
  const result: IAutoMovieMotionStride.IResult =
    AutoMovieEngineMotionStride.preparePlan(props);
  if (result.success === false) throw new Error(result.errors[0]!.reason);
  return result.value;
}

describe("AutoMovieEngineMotionStride.preparePlace", (): void => {
  test("collects authored stance and search errors before asking for the carrier", (): void => {
    const result = AutoMovieEngineMotionStride.preparePlace({
      carrier: () => { throw new Error("An invalid stride cannot sample its carrier."); },
      mount: { x: 0, y: 0, z: 0 },
      stances: [{ start: 1, end: 0 }],
      lift: -1,
      start: 0,
      end: 1,
      foothold: { sole: [], radius: -1, spacing: 0 },
    });
    assert.ok(!result.success);
    assert.deepEqual(result.errors.map(({ path }) => path), [
      "$input.stances[0].end",
      "$input.lift",
      "$input.foothold.radius",
      "$input.foothold.spacing",
    ]);
  });

  /**
   * Both stride entry points prepare the same holding sole on uneven ground.
   *
   * Scenarios:
   *
   * 1. A 20 cm ledge crosses the nominal sole. The lower ramp slips, so both
   *    stride plans plant 4 mm onto the upper 10 degree ramp at fixed times.
   * 2. Shuffled reads hold the new plants and swing between them without
   *    re-reading terrain or the carrier.
   * 3. A zero-radius sole across the ledge refuses in both entry points.
   * 4. The resolved height of a flat contact puts it outside a tilted
   *    carrier's leg range.
   * 5. A 20 cm search stops after 4,096 sites and reports that the grid is
   *    unresolved. Author spacing reaches the nearest holding contact.
   * 6. A smaller disk tests all its sites and reports that none hold.
   * 7. Spacing below the film refinement resolution is refused before a trial.
   */
  test("both stride entry points prepare the same holding sole on uneven ground", (): void => {
    const radians: number = Math.PI / 18;
    const gradient: number = Math.tan(radians);
    const normal: IAutoMovieVector3 = {
      x: -Math.sin(radians),
      y: Math.cos(radians),
      z: 0,
    };
    let groundReads: number = 0;
    let carrierReads: number = 0;
    function height(x: number): number {
      ++groundReads;
      return x * gradient + (x < 0 ? 0 : 0.2);
    }
    const ground: IAutoMovieMotionGround = {
      height,
      sample: (x: number): IAutoMovieWorldGroundSample => ({
        height: height(x),
        normal,
      }),
      friction: (x: number): number => (x < 0 ? 0 : 1),
    };
    function carrier(t: number): IAutoMovieTransform {
      ++carrierReads;
      return {
        translation: { x: 0, y: 0, z: t },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      };
    }
    const base: IAutoMovieMotionStride.IProps = {
      carrier,
      mount: { x: 0, y: 0, z: 0 },
      start: 0,
      end: 1.25,
      lift: 0.1,
      cycle: preparedClock({
        name: "stride",
        start: 0,
        frequency: 1,
      }),
      footfall: { effector: "foreLeft", touchdown: 0, duty: 0.5 },
      ground,
    };
    const foothold: IAutoMovieMotionStride.IFootholdSearch = {
      radius: 0.005,
      sole: [
        { x: -0.004, y: 0, z: -0.01 },
        { x: 0.004, y: 0, z: -0.01 },
        { x: -0.004, y: 0, z: 0.01 },
        { x: 0.004, y: 0, z: 0.01 },
      ],
    };
    const stances: readonly IAutoMovieMotionStride.IWindow[] = [
      { start: 0, end: 0.5 },
      { start: 1, end: 1.5 },
    ];
    const cyclic: ReturnType<typeof AutoMovieEngineMotionStride.preparePlan> =
      AutoMovieEngineMotionStride.preparePlan({ ...base, foothold });
    const authored: ReturnType<typeof AutoMovieEngineMotionStride.preparePlace> =
      AutoMovieEngineMotionStride.preparePlace({ ...base, foothold, stances });
    if (!cyclic.success) throw new Error(cyclic.errors[0]!.reason);
    if (!authored.success) throw new Error(authored.errors[0]!.reason);

    const groundCount: number = groundReads;
    const carrierCount: number = carrierReads;
    const y: number = 0.2 + 0.004 * gradient;
    for (const plan of [cyclic.value, authored.value]) {
      assert.equal(plan.stances.length, 2, "keeps exactly two timed stances");
      for (const [index, window] of stances.entries()) {
        const stance: IAutoMovieMotionStride.IStance = plan.stances[index]!;
        assert.ok(stance.index === index &&
            nclose(stance.start, window.start, 1e-12) &&
            nclose(stance.end, window.end, 1e-12) &&
            vclose(stance.position, { x: 0.004, y, z: 0.25 + index }, 1e-12) &&
            stance.normal !== null &&
            stance.normal !== undefined &&
            vclose(stance.normal, normal, 1e-12), "the sole plants on the upper ramp at its original stance times");
      }
      for (const t of [1.25, 0.75, 0, 0.75]) {
        const foot: IAutoMovieMotionStride.IFoot = plan.sample(t);
        const swing: boolean = t === 0.75;
        assert.ok(foot.planted === !swing &&
            vclose(foot.position, { x: 0.004, y: y + (swing ? 0.1 : 0), z: t || 0.25 }, 1e-12), "a shuffled read uses the relocated plants as its swing endpoints");
      }
    }
    assert.deepEqual(groundReads, groundCount, "sampling never reads terrain");
    assert.deepEqual(carrierReads, carrierCount, "sampling never reads the carrier");

    const fixed: IAutoMovieMotionStride.IFootholdSearch = {
      ...foothold,
      radius: 0,
    };
    for (const attempt of [
      AutoMovieEngineMotionStride.preparePlan({ ...base, foothold: fixed }),
      AutoMovieEngineMotionStride.preparePlace({ ...base, foothold: fixed, stances }),
    ])
      assert.ok(!attempt.success &&
          attempt.errors[0]!.reason.includes("stance 0 at 0 s") &&
          attempt.errors[0]!.reason.includes("clearance under the whole sole"), "a supported centre with the sole over the ledge gives a stance refusal");

    const tilted: ReturnType<typeof AutoMovieEngineMotionStride.preparePlace> =
      AutoMovieEngineMotionStride.preparePlace({
        ...base,
        carrier: (t: number): IAutoMovieTransform => ({
          ...carrier(t),
          rotation: {
            x: 0,
            y: 0,
            z: Math.sin(Math.PI / 12),
            w: Math.cos(Math.PI / 12),
          },
        }),
        ground: {
          height: (): number => 0.2,
          normal: (): IAutoMovieVector3 => ({ x: 0, y: 1, z: 0 }),
        },
        range: {
          nominal: { x: 0, y: 0, z: 0 },
          deviation: { x: 0.01, y: 1, z: 1 },
        },
        foothold: fixed,
        stances,
      });
    assert.ok(!tilted.success && tilted.errors[0]!.reason.includes("outside the stance range"), "a 20 cm rise moves 10 cm along the rolled carrier's local x axis");

    let trials: number = 0;
    const bounded: IAutoMovieMotionStride.IPlace = {
      ...base,
      stances: [stances[0]!],
      ground: {
        height: (): number => 0,
        sample: (x: number): IAutoMovieWorldGroundSample => {
          ++trials;
          return {
            height: 0,
            normal: Math.abs(x) >= 0.115 ? { x: 0, y: 1, z: 0 } : null,
          };
        },
      },
    };
    const broad: IAutoMovieMotionStride.IFootholdSearch = {
      ...foothold,
      radius: 0.2,
    };
    const unresolved: ReturnType<typeof AutoMovieEngineMotionStride.preparePlace> =
      AutoMovieEngineMotionStride.preparePlace({ ...bounded, foothold: broad });
    assert.ok(!unresolved.success &&
        unresolved.errors[0]!.reason.includes("foothold search unresolved") &&
        trials === 4_096, "remaining sites give an unresolved search after exactly 4,096 trials");

    const spaced: ReturnType<typeof AutoMovieEngineMotionStride.preparePlace> =
      AutoMovieEngineMotionStride.preparePlace({
        ...bounded,
        foothold: { ...broad, spacing: 0.02 },
      });
    assert.ok(spaced.success &&
        vclose(spaced.value.stances[0]!.position, { x: -0.12, y: 0, z: 0.25 }, 1e-12), "the declared spacing reaches the nearest support and breaks the tie by x");

    trials = 0;
    const exhausted: ReturnType<typeof AutoMovieEngineMotionStride.preparePlace> =
      AutoMovieEngineMotionStride.preparePlace({
        ...bounded,
        foothold: { ...broad, radius: 0.002 },
      });
    assert.ok(!exhausted.success &&
        exhausted.errors[0]!.reason.includes("no holding foothold found at the sampled sites") &&
        trials === 13, "the two-interval disk reports complete failure after trialling all 13 sites");

    trials = 0;
    const invalidSearches: readonly [
      string,
      Partial<IAutoMovieMotionStride.IFootholdSearch>,
    ][] = [
      ["spacing", { spacing: 0.0005 }],
      ["radius", { radius: -1 }],
      ["radius", { radius: Infinity }],
    ];
    for (const [axis, patch] of invalidSearches) {
      const invalid = AutoMovieEngineMotionStride.preparePlace({
        ...bounded,
        foothold: { ...broad, ...patch },
      });
      assert.ok(!invalid.success &&
          invalid.errors[0]!.reason.includes(`foothold ${axis}`) &&
          trials === 0, `invalid foothold ${axis} is refused before querying terrain`);
    }
  });

  /**
   * `AutoMovieEngineMotionStride.preparePlace` plants a limb at Raibert's neutral point
   * over stance windows given in film seconds and swings it between them.
   *
   * Scenarios:
   *
   * 1. A carrier walking straight at 1.5 m/s with stances 1-1.6 s, 2.2-2.8 s, and
   *    two at 3 s plants each foot under the mount at its stance's middle second
   *    (1.3 s, 2.5 s, 3 s, and 4 s, the middle of the last stance's part of the
   *    window ending at 5 s).
   * 2. Before the first stance the foot stands on its first plant; at the middle of
   *    a swing it is halfway between the plants at the lift height.
   * 3. Explicit steady windows and the corresponding gait match at landings,
   *    releases and mid-swings.
   * 4. Uneven windows release the plant at the exact lift-off second and take
   *    the next plant at touchdown.
   * 5. No window, a window that lifts before it lands, a window that lands before
   *    the last one lifts, a negative lift and a planned window that ends before
   *    it starts are refused.
   * 6. At a shared touchdown, the lasting stance owns the exact second after a
   *    zero-width stance at the same time.
   * 7. With a range of 0.5 m about 0.3 m ahead, a stance sweeping 0.45 m each way
   *    about the 0.5 m mount reaches 0.95 m at its touchdown, so it plants 0.15 m
   *    behind the neutral point, just inside the range's 0.8 m end. A range of 0.4
   *    m is shorter than the sweep and leaves the neutral point.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the neutral-point plants over given windows, the stand before the first window, the swing's midpoint, the agreement with `plan` and every refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Calls `place` and `plan` on a literal carrier and a constant-frequency cycle and reads the returned stances and samples.
   * @evidence contracts/development/testing.md#independent-expectations Plants are the carrier's literal position, 1.5 m/s times the middle second plus the mount's 0.5 m lead; a minimum-jerk share is one half at the swing's middle and `sin(pi / 2)` is 1.
   */
  test("`AutoMovieEngineMotionStride.preparePlace` plants a limb at Raibert's neutral point over stance windows given in film seconds and swings it between them", (): void => {
    const carrier: (t: number) => IAutoMovieTransform = (
      t: number,
    ): IAutoMovieTransform => ({
      translation: { x: 0, y: 1, z: 1.5 * t },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    });
    const placed: IAutoMovieMotionStride.IResult = AutoMovieEngineMotionStride.preparePlace(
        {
          carrier,
          mount: { x: 0.2, y: 0, z: 0.5 },
          stances: [
            { start: 1, end: 1.6 },
            { start: 2.2, end: 2.8 },
            { start: 3, end: 3 },
            { start: 3, end: Infinity },
          ],
          lift: 0.1,
          start: 0,
          end: 5,
        },
      );
    if (!placed.success) throw new Error(placed.errors[0]!.reason);
    const plan: IAutoMovieMotionStride.IPlan = placed.value;
    assert.ok([1.3, 2.5, 3, 4].every(
        (middle: number, k: number): boolean =>
          nclose(plan.stances[k]!.position.z, 1.5 * middle + 0.5, 1e-12) &&
          nclose(plan.stances[k]!.position.x, 0.2, 1e-12) &&
          plan.stances[k]!.position.y === 0,
      ), "each plant is the mount at its stance's middle second");
    for (const [deviation, shift] of [
      [0.5, -0.15],
      [0.4, 0],
    ] as const) {
      let carrierReads: number = 0;
      const bounded: IAutoMovieMotionStride.IResult = AutoMovieEngineMotionStride.preparePlace(
          {
            carrier: (t: number): IAutoMovieTransform => {
              ++carrierReads;
              return carrier(t);
            },
            mount: { x: 0.2, y: 0, z: 0.5 },
            stances: [{ start: 1, end: 1.6 }],
            lift: 0.1,
            range: {
              nominal: { x: 0.2, y: 0, z: 0.3 },
              deviation: { x: 0.1, y: 0, z: deviation },
            },
            start: 0,
            end: 5,
          },
        );
      if (!bounded.success) throw new Error(bounded.errors[0]!.reason);
      const at: IAutoMovieVector3 = bounded.value.stances[0]!.position;
      assert.ok(nclose(at.x, 0.2, 1e-12) && nclose(at.z, 1.95 + 0.5 + shift, 1e-12), `a ${deviation} m range plants ${shift} m off the neutral point (${at.z} m)`);
      const count: number = carrierReads;
      for (const t of [1.3, 1, 1.6, 1.3]) {
        assert.ok(vclose(
            bounded.value.sample(t).position,
            { x: 0.2, y: 0, z: 1.95 + 0.5 + shift },
            1e-12,
          ), "retains the bounded plant");
      }
      assert.equal(count, 10, "reads eight grid nodes, the end and midpoint");
      assert.deepEqual(carrierReads, count, "sampling makes no carrier reads");
    }
    const before: IAutoMovieMotionStride.IFoot = plan.sample(0.5);
    assert.ok(before.planted && before.position.z === plan.stances[0]!.position.z, "before the first stance the foot stands on its first plant");
    const swing: IAutoMovieMotionStride.IFoot = plan.sample(1.9);
    assert.ok(!swing.planted &&
        nclose(swing.position.z, 3.35, 1e-12) &&
        nclose(swing.position.y, 0.1, 1e-12), "mid-swing the foot is halfway between plants at the lift height");
    const touchdown: IAutoMovieMotionStride.IFoot = plan.sample(3);
    assert.ok(touchdown.planted &&
        touchdown.stance === 3 &&
        nclose(touchdown.position.z, 6.5, 1e-12), "the lasting stance owns the exact shared touchdown");

    const cycle: IAutoMovieMotionCycle.IPlanned =
      preparedClock({
        name: "stride",
        start: -10,
        frequency: 1,
      });
    const footfall: IAutoMovieMotionCycle.IFootfall = {
      effector: "foreLeft",
      touchdown: 0.25,
      duty: 0.5,
    };
    const steady: IAutoMovieMotionStride.IResult = AutoMovieEngineMotionStride.preparePlan(
        {
          carrier,
          mount: { x: 0.2, y: 0, z: 0.5 },
          cycle,
          footfall,
          lift: 0.1,
          start: 0,
          end: 4,
        },
      );
    if (!steady.success) throw new Error(steady.errors[0]!.reason);
    const windows: IAutoMovieMotionStride.IResult = AutoMovieEngineMotionStride.preparePlace(
        {
          carrier,
          mount: { x: 0.2, y: 0, z: 0.5 },
          stances: [-1, 0, 1, 2, 3, 4].map(
            (cycle: number): IAutoMovieMotionStride.IWindow => ({
              start: cycle + 0.25,
              end: cycle + 0.75,
            }),
          ),
          lift: 0.1,
          start: 0,
          end: 4,
        },
      );
    if (!windows.success) throw new Error(windows.errors[0]!.reason);
    for (const t of [0, 0.25, 0.5, 0.75, 1, 3.75, 4]) {
      const authored: IAutoMovieMotionStride.IFoot = windows.value.sample(t);
      const timed: IAutoMovieMotionStride.IFoot = steady.value.sample(t);
      assert.ok(authored.stance === timed.stance &&
          authored.planted === timed.planted &&
          nclose(authored.swing, timed.swing, 1e-12) &&
          nclose(authored.heading, timed.heading, 1e-12) &&
          vclose(authored.position, timed.position, 1e-12), `steady stance and swing at ${t} s`);
    }

    const changing: IAutoMovieMotionStride.IResult = AutoMovieEngineMotionStride.preparePlace(
        {
          carrier,
          mount: { x: 0.2, y: 0, z: 0.5 },
          stances: [
            { start: 0, end: 0.6 },
            { start: 1, end: 1.5 },
            { start: 1.8, end: 2.2 },
            { start: 2.5, end: 2.9 },
          ],
          lift: 0.1,
          start: 0,
          end: 3,
        },
      );
    if (!changing.success) throw new Error(changing.errors[0]!.reason);
    for (const [t, planted, stance, z] of [
      [0.599, true, 0, 0.95],
      [0.6, false, 0, 0.95],
      [1, true, 1, 2.375],
      [1.5, false, 1, 2.375],
      [1.8, true, 2, 3.5],
      [2.2, false, 2, 3.5],
      [2.5, true, 3, 4.55],
      [2.9, true, 3, 4.55],
    ] as const) {
      const foot: IAutoMovieMotionStride.IFoot = changing.value.sample(t);
      assert.ok(foot.planted === planted &&
          foot.stance === stance &&
          nclose(foot.swing, 0, 1e-12) &&
          vclose(foot.position, { x: 0.2, y: 0, z }, 1e-12), `plant membership and endpoint at ${t} s`);
    }

    const base: IAutoMovieMotionStride.IPlace = {
      carrier,
      mount: { x: 0, y: 0, z: 0 },
      stances: [{ start: 0, end: 1 }],
      lift: 0.1,
      start: 0,
      end: 2,
    };
    for (const [title, props] of [
      ["no window", { ...base, stances: [] }],
      [
        "a window lifting before it lands",
        { ...base, stances: [{ start: 1, end: 0.5 }] },
      ],
      [
        "a window landing before the last lifts",
        {
          ...base,
          stances: [
            { start: 0, end: 1 },
            { start: 0.8, end: 2 },
          ],
        },
      ],
      ["a negative lift", { ...base, lift: -0.1 }],
      ["a window ending before it starts", { ...base, end: -1 }],
    ] as const)
      assert.ok(AutoMovieEngineMotionStride.preparePlace(props).success === false, `${title} is refused`);
  });
});

describe("AutoMovieEngineMotionStride.preparePlan", (): void => {
  /**
   * `AutoMovieEngineMotionStride.preparePlan` plants a limb at Raibert's neutral point
   * over Hildebrand stance windows and swings it between plants, as a pure
   * function of time.
   *
   * Scenarios:
   *
   * 1. A carrier walking straight at 1.5 m/s on a 1 Hz planned cycle, with a 0.6
   *    duty factor and a 0.25 touchdown share, plans stances at turns
   *    `k + 0.25` to `k + 0.85` covering the window and the swing beyond its end,
   *    each plant `v T_s / 2 = 0.45` m ahead of the mount's touchdown position,
   *    the closed form of Raibert's neutral point.
   * 2. A planted foot holds its plant; a swinging foot follows the minimum-jerk
   *    share horizontally and reaches the lift height at mid-swing; it leaves
   *    and meets each plant continuously.
   * 3. On a circular carrier path and a sloped ground each plant is the mount's
   *    world point at the stance's middle second, on the ground, facing the
   *    carrier's heading then.
   * 4. A mirrored carrier and mount give mirrored plants; a translated carrier
   *    and ground give translated plants; shuffled, repeated reads agree bitwise
   *    with sequential ones.
   * 5. A cycle that stops mid-stride leaves its last foot planted for good,
   *    under the mount at the middle of that stance's part inside the window.
   * 6. A duty factor of 0 or 1, a touchdown share of 1, a negative lift and a
   *    window that ends before it starts are refused.
   * 7. The head pitches at lift-off, the gait clock's origin or the leading
   *    touchdown, at the timing's own sign and number of beats.
   * 8. A window ending at a reachable lift-off includes the incoming plant and
   *    reads swing at that endpoint.
   * 9. A distance cycle reaches its last toe-off turn at the start of a hold.
   *    The next touchdown is unreachable, so the foot keeps its only plant.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the stance windows, the neutral point, the swing's quintic and lift, curved and sloped carriers, the mirror, translation and order properties, a stopped cycle and every refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Calls `plan` on literal carriers, constant-frequency planned cycles and grounds and reads the returned stances and samples directly. Reads `headPitch` at phases chosen independently of the stride plan.
   * @evidence contracts/development/testing.md#independent-expectations Stance times come from the cycle's literal frequency and start, plants from the hand-written carrier at each middle second, the 0.45 m lead from `v T_s / 2`, and the swing from the minimum-jerk polynomial and `sin(π u)` written out in the test.
   */
  test("`AutoMovieEngineMotionStride.preparePlan` plants a limb at Raibert's neutral point over Hildebrand stance windows and swings it between plants, as a pure function of time", (): void => {
    const support: (turns: number) => number =
      AutoMovieEngineMotionStride.prepareHeadPitch("support", 12, 0.1875);
    const bob: (turns: number) => number =
      AutoMovieEngineMotionStride.prepareHeadPitch("bob", 12, 0.125);
    const lead: (turns: number) => number =
      AutoMovieEngineMotionStride.prepareHeadPitch("lead", 12, 0.6875);
    assert.ok(nclose(support(3.1875), -12, 1e-12) &&
        nclose(support(3.4375), 12, 1e-12) &&
        nclose(support(3.25), -12 * Math.SQRT1_2, 1e-12), "support pitch peaks nose-up at lift-off and repeats twice per stride");
    assert.ok(nclose(bob(0), -12, 1e-12) && nclose(bob(0.25), 12, 1e-12), "bob pitch follows the clock origin twice per stride");
    assert.ok(nclose(lead(-1.3125), 12, 1e-12) && nclose(lead(-0.8125), -12, 1e-12), "lead pitch peaks nose-down at the leading touchdown once per stride");

    const speed: number = 1.5;
    // A 1 Hz stride cycle that started 10 s before the window: turns = t + 10,
    // so stance index K touches down at film second K − 10 + 0.25.
    const cycle: IAutoMovieMotionCycle.IPlanned =
      preparedClock({
        name: "stride",
        start: -10,
        frequency: 1,
      });
    const footfall: IAutoMovieMotionCycle.IFootfall = {
      effector: "foreLeft",
      touchdown: 0.25,
      duty: 0.6,
    };
    const straight: (t: number) => IAutoMovieTransform = (
      t: number,
    ): IAutoMovieTransform => frame(0, 0, speed * t, 0);
    const base: IAutoMovieMotionStride.IProps = {
      carrier: straight,
      mount: { x: 0.2, y: 0.9, z: 0.3 },
      cycle,
      footfall,
      lift: 0.08,
      start: 0,
      end: 4,
    };

    // 1. Stance windows and the neutral point.
    const walk: IAutoMovieMotionStride.IPlan = planned(base);
    assert.ok(JSON.stringify(
        walk.stances.map((s: IAutoMovieMotionStride.IStance): number => s.index),
      ) === JSON.stringify([9, 10, 11, 12, 13, 14]), "stances from the one in progress at the start to the one after the last swing");
    for (const stance of walk.stances) {
      const k: number = stance.index - 10;
      assert.ok(nclose(stance.start, k + 0.25, 1e-15) && nclose(stance.end, k + 0.85, 1e-15), `stance ${k} window`);
      assert.ok(vclose(
          stance.position,
          { x: 0.2, y: 0, z: 0.3 + speed * (k + 0.25) + (speed * 0.6) / 2 },
          1e-12,
        ) && stance.heading === 0, `stance ${k} plant leads the touchdown mount by v T_s / 2`);
    }

    // 2. Planted and swinging.
    const planted: IAutoMovieMotionStride.IFoot = walk.sample(0.5);
    assert.ok(planted.planted &&
        walk.stances[planted.stance]!.index === 10 &&
        vclose(planted.position, walk.stances[1]!.position, 0), "planted in stance 10 at 0.5 s");
    const from: IAutoMovieMotionStride.IStance = walk.stances[1]!;
    const to: IAutoMovieMotionStride.IStance = walk.stances[2]!;
    for (const t of [0.9, 1.05, 1.2]) {
      const u: number = (t - 0.85) / 0.4;
      const share: number = 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5;
      const foot: IAutoMovieMotionStride.IFoot = walk.sample(t);
      assert.ok(!foot.planted &&
          nclose(foot.swing, u, 1e-12) &&
          vclose(
            foot.position,
            {
              x: 0.2,
              y: 0.08 * Math.sin(Math.PI * u),
              z: 1.125 + 1.5 * share,
            },
            1e-12,
          ), `swing at ${t} s`);
    }
    assert.ok(nclose(walk.sample(1.05).position.y, 0.08, 1e-15), "the apex is the lift at mid-swing");
    assert.ok(vclose(walk.sample(0.85 + 1e-9).position, from.position, 1e-6) &&
        vclose(walk.sample(1.25 - 1e-9).position, to.position, 1e-6), "lift-off and touchdown are continuous");
    assert.ok(JSON.stringify(walk.sample(-3)) === JSON.stringify(walk.sample(0)) &&
        JSON.stringify(walk.sample(9)) === JSON.stringify(walk.sample(4)), "reads clamp to the window");

    // 3. A circular path on a sloped ground.
    const radius: number = 5;
    const rate: number = 0.3;
    function circle(t: number): IAutoMovieTransform {
      const heading: number = rate * t;
      return frame(
        radius - radius * Math.cos(heading),
        0,
        radius * Math.sin(heading),
        heading,
      );
    }
    const slope: IAutoMovieMotionGround = {
      height: (x: number, z: number): number => 0.1 * x + 0.05 * z,
    };
    const curved: IAutoMovieMotionStride.IPlan = planned({
      ...base,
      carrier: circle,
      ground: slope,
    });
    for (const stance of curved.stances) {
      const middle: number = (stance.start + stance.end) / 2;
      const heading: number = rate * middle;
      const c: number = Math.cos(heading);
      const s: number = Math.sin(heading);
      const x: number = radius - radius * c + c * 0.2 + s * 0.3;
      const z: number = radius * s - s * 0.2 + c * 0.3;
      assert.ok(vclose(stance.position, { x, y: 0.1 * x + 0.05 * z, z }, 1e-12) &&
          nclose(stance.heading, (heading * 180) / Math.PI, 1e-10), `curved stance ${stance.index} plant`);
    }

    // 4. Mirror, translation and read order.
    const mirrored: IAutoMovieMotionStride.IPlan = planned({
      ...base,
      carrier: (t: number): IAutoMovieTransform => {
        const heading: number = -rate * t;
        return frame(
          -(radius - radius * Math.cos(-heading)),
          0,
          radius * Math.sin(-heading),
          heading,
        );
      },
      mount: { x: -0.2, y: 0.9, z: 0.3 },
    });
    const turned: IAutoMovieMotionStride.IPlan = planned({
      ...base,
      carrier: circle,
    });
    mirrored.stances.forEach(
      (stance: IAutoMovieMotionStride.IStance, i: number): void => {
        const other: IAutoMovieMotionStride.IStance = turned.stances[i]!;
        assert.ok(vclose(
            stance.position,
            { x: -other.position.x, y: other.position.y, z: other.position.z },
            1e-12,
          ) && nclose(stance.heading, -other.heading, 1e-12), `mirrored stance ${stance.index}`);
      },
    );
    const moved: IAutoMovieMotionStride.IPlan = planned({
      ...base,
      carrier: (t: number): IAutoMovieTransform => {
        const placed: IAutoMovieTransform = circle(t);
        return {
          ...placed,
          translation: {
            x: placed.translation.x + 3,
            y: placed.translation.y + 0.5,
            z: placed.translation.z - 2,
          },
        };
      },
      ground: { height: (): number => 0.5 },
    });
    moved.stances.forEach(
      (stance: IAutoMovieMotionStride.IStance, i: number): void => {
        const other: IAutoMovieMotionStride.IStance = turned.stances[i]!;
        assert.ok(vclose(
            stance.position,
            {
              x: other.position.x + 3,
              y: other.position.y + 0.5,
              z: other.position.z - 2,
            },
            1e-12,
          ), `translated stance ${stance.index}`);
      },
    );
    const times: number[] = Array.from(
      { length: 97 },
      (_: unknown, i: number): number => i / 24,
    );
    const sequential: string[] = times.map((t: number): string =>
      JSON.stringify(curved.sample(t)),
    );
    const shuffled: number[] = times
      .map((_: number, i: number): number => (i * 37) % times.length)
      .concat([5, 5, 0, 96]);
    assert.ok(shuffled.every(
        (i: number): boolean =>
          JSON.stringify(curved.sample(times[i]!)) === sequential[i],
      ), "shuffled and repeated reads agree bitwise");

    // 5. A cycle that stops at 3.5 s leaves stance 13, touched down at 3.25 s,
    // planted for good, under the mount at the middle of 3.25 s to the window's
    // end, and starts no later stance.
    const stopped: IAutoMovieMotionStride.IPlan = planned({
      ...base,
      cycle: preparedClock({
        name: "stride",
        start: -10,
        end: 3.5,
        frequency: 1,
      }),
    });
    const halted: IAutoMovieMotionStride.IStance =
      stopped.stances[stopped.stances.length - 1]!;
    assert.ok(halted.index === 13 &&
        halted.end === Infinity &&
        vclose(
          halted.position,
          { x: 0.2, y: 0, z: 0.3 + speed * ((3.25 + 4) / 2) },
          1e-12,
        ) &&
        stopped.sample(3.9).planted, "a stopped cycle keeps its last foot planted");
    const endingAtLift: IAutoMovieMotionStride.IPlan = planned({
      ...base,
      footfall: { ...footfall, duty: 0.5 },
      start: 0.25,
      end: 0.75,
    });
    const lifting: IAutoMovieMotionStride.IFoot = endingAtLift.sample(0.75);
    assert.ok(endingAtLift.stances.length === 2 &&
        endingAtLift.stances[1]!.start === 1.25 &&
        !lifting.planted &&
        lifting.stance === 0 &&
        nclose(lifting.swing, 0, 1e-12) &&
        vclose(lifting.position, { x: 0.2, y: 0, z: 1.05 }, 1e-12), "the window endpoint belongs to the swing that starts there");
    const held: IAutoMovieMotionStride.IPlan = planned({
      ...base,
      cycle: distanceClock({
        name: "hold after braking",
        profile: requireTrajectoryValue(AutoMovieEngineMotionTrajectory.speedProfile({
          start: 2,
          speed: 1,
          deceleration: 1,
          stretches: [
            { kind: "seconds", duration: 1, speed: 0 },
            { kind: "seconds", duration: 1, speed: 0 },
          ],
        })),
        strides: [{ speed: 0, length: 1 }],
      }),
      carrier: (t: number): IAutoMovieTransform => {
        const elapsed: number = Math.min(1, Math.max(0, t - 2));
        return frame(0, 0, elapsed - elapsed ** 2 / 2, 0);
      },
      footfall: { ...footfall, touchdown: 0, duty: 0.5 },
      start: 2,
      end: 4,
    });
    assert.ok(held.stances.length === 1 &&
        held.stances[0]!.start === 2 &&
        held.stances[0]!.end === 3 &&
        held.sample(4).planted &&
        vclose(held.sample(4).position, { x: 0.2, y: 0, z: 0.675 }, 1e-12), "the final turn is first reached at 3 s, before the hold ends at 4 s");

    // 6. Refusals.
    for (const [name, props] of [
      ["a zero duty factor", { ...base, footfall: { ...footfall, duty: 0 } }],
      ["a unit duty factor", { ...base, footfall: { ...footfall, duty: 1 } }],
      [
        "a unit touchdown share",
        { ...base, footfall: { ...footfall, touchdown: 1 } },
      ],
      [
        "a negative touchdown share",
        { ...base, footfall: { ...footfall, touchdown: -0.25 } },
      ],
      ["a negative lift", { ...base, lift: -0.1 }],
      ["a reversed window", { ...base, start: 2, end: 1 }],
    ] as const)
      assert.ok(AutoMovieEngineMotionStride.preparePlan(props).success === false, `${name} is refused`);
  });
});

function distanceClock(props: IAutoMovieMotionCycle.IDistance) {
  const prepared = AutoMovieEngineMotionCycle.prepareFromDistance(props);
  assert.ok(prepared.success);
  return prepared.value;
}
