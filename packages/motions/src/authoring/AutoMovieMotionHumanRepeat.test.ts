import type { IHumanStrokeStroked } from "../internal/repeat-placement/IHumanStrokeStroked";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineSweepRotation,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanRepeatMeeting,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionMeetingRole,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanMeeting,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanRepeat,
} from "../index";
import {
  prepareMotionMeeting,
} from "../internal/meeting-timing/prepareMotionMeeting";
import {
  prepareHumanReachTrajectoryArmResult,
} from "../internal/reach-placement/prepareHumanReachTrajectoryArmResult";
import type { IHumanStrokeArm } from "../internal/repeat-placement/IHumanStrokeArm";
import type {
  IHumanStrokeClock,
} from "../internal/repeat-placement/IHumanStrokeClock";
import { humanStrokeArm } from "../internal/repeat-placement/humanStrokeArm";
import {
  humanStrokeClock,
} from "../internal/repeat-placement/humanStrokeClock";
import {
  prepareHumanStrokeAt,
} from "../internal/repeat-placement/prepareHumanStrokeAt";
import {
  resolve as humanSkillResolve,
} from "../internal/striking-timing/human-skill/resolve";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import { AutoMovieMotionHumanFrame } from "./AutoMovieMotionHumanFrame";

/**
 * `AutoMovieMotionHumanRepeat.of` strokes an arm on top of the hold beneath
 * it, as one reach-stage modifier, without claiming the arm.
 *
 * The base holds the standing body's right palm raised before the chest; the
 * stroke runs three cycles from 0.6 s to 2.2 s of 2.6 s.
 *
 * Scenarios:
 *
 * 1. A between stroke from the held place A to B 0.15 m to its right puts
 *    the palm on A blended toward B by the stroke's swing. Its keys match to
 *    the fit's hundredth of a millimetre and intermediate playback stays
 *    within film refinement. The hold is unchanged outside the window.
 * 2. Its events `w1` to `w3` sit at the turns as shares of 2.6 s, and its
 *    part claims no channel and reports two draws per cycle.
 * 3. A twist of 30 degrees about the palm's normal keeps the palm where the
 *    hold puts it and turns the hand about that normal by the swing.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the stroke over a hold, its events and claims, and the twist.
 * @evidence contracts/development/testing.md#behavioral-verification Composes acts of a held base and the repeat, and reads the posed palm.
 * @evidence contracts/development/testing.md#independent-expectations Derives the cycle lengths and amplitudes from the reported draws, then applies the minimum-jerk formula to the authored palm segment and twist.
 */
describe("repeat arm", () => {
  /**
   * How closely the arm's fit puts the palm on a goal it can meet, metres: a
   * hundredth of a millimetre.
   */
  const FIT: number = 1e-5;

  test("`AutoMovieMotionHumanRepeat.of` strokes an arm on top of the hold beneath it, as one reach-stage modifier, without claiming the arm", async () => {
    const body = await humanFixtureBody("m-average");
    const rest: IAutoMovieMotionHumanPosture = motionActionContext(body, {})
      .entry.posture;
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const demand = body.poseResolution.prepareBones([
      "rightHand",
      "rightLowerArm",
    ]);
    const bones = (posture: IAutoMovieMotionHumanPosture) => demand.map(
      display(posture),
    );
    const surface = AutoMovieMotionHumanHandFrame.prepareOf(
      body,
      "right",
      "palm",
    );
    const palm = (posture: IAutoMovieMotionHumanPosture) => surface(
      bones(posture),
    );
    const resting = bones(rest);
    const loose: IAutoMovieMotionHumanPosture = {
      ...rest,
      limbs: {
        ...rest.limbs,
        rightArm: {
          point: AutoMovieEngineVector3.add(
            resting[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
            { x: 0.05, y: 0.3, z: 0.25 },
          ),
          bend: AutoMovieEngineVector3.add(
            resting[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition,
            { x: -0.1, y: 0, z: 0 },
          ),
        },
      },
    };
    // The hold's turn is the one the fit gives the raised hand, so it is met.
    const held: IAutoMovieMotionHumanPosture = {
      ...loose,
      limbs: {
        ...loose.limbs,
        rightArm: {
          ...loose.limbs.rightArm!,
          rotation: bones(loose)[AutoMovieEngineBoneIndex.rightHand]!.worldRotation,
        },
      },
    };
    const context = motionActionContext(
      body,
      {},
      { subject: "a", posture: held },
    );
    const A = palm(held);
    const B: IAutoMovieVector3 = AutoMovieEngineVector3.add(A.point, {
      x: -0.15,
      y: 0,
      z: 0,
    });
    // The held palm's own frame (+Y its normal, +Z its forward), so the goal's
    // turn is the one the hold already meets.
    const y: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(A.normal);
    const z: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(
        A.forward,
        AutoMovieEngineVector3.scale(y, AutoMovieEngineVector3.dot(A.forward, y)),
      ),
    );
    const x: IAutoMovieVector3 = AutoMovieEngineVector3.cross(y, z);
    const basis: number[] = [0, 0, 0, 1];
    AutoMovieEngineSweepRotation.fromBasis(
      [x.x, x.y, x.z, y.x, y.y, y.z, z.x, z.y, z.z],
      0,
      3,
      6,
      basis,
      0,
    );
    const facing = { x: basis[0]!, y: basis[1]!, z: basis[2]!, w: basis[3]! };
    const world = (position: IAutoMovieVector3): IAutoMovieMotionFrameTarget => ({
      type: "world",
      transform: { position, rotation: facing },
    });
    const phases: IAutoMovieMotionHumanPhases<
      "reach" | "wave" | "rest" | "start" | "end"
    > = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "reach", length: 0.6, fixed: true },
        { name: "wave", length: 1.6, fixed: true },
        { name: "rest", length: 0.4, fixed: true },
      ],
    }));
    const base = AutoMovieMotionHumanBase.entered(context, { phases });
    function act(part: IAutoMovieMotionHumanPreparedPart) {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts: [part],
      }));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return (time: number) => read(time, [], undefined, held);
    }
    const segment = AutoMovieEngineVector3.prepareLerp(A.point, B);

    // 1. A between stroke over the hold.
    const between: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanRepeat.of(context, {
      phases,
      stroke: {
        type: "between",
        from: {
          effector: { type: "hand", side: "right" },
          target: world(A.point),
        },
        to: { effector: { type: "hand", side: "right" }, target: world(B) },
      },
      count: 3,
      start: "wave",
      end: "rest",
      events: "w",
    }));
    const waved = act(between);
    function draw(key: string): number {
      return between.variations?.find((use) => use.key === key)?.value ?? NaN;
    }
    const periods: readonly number[] = [0, 1, 2].map((n): number =>
      draw(`repeat.period.${n}`),
    );
    const total: number = periods.reduce(
      (sum, period): number => sum + period,
      0,
    );
    const bounds: readonly number[] = [
      0.6,
      0.6 + (1.6 * periods[0]!) / total,
      0.6 + (1.6 * (periods[0]! + periods[1]!)) / total,
      2.2,
    ];
    const amplitudes: readonly number[] = [0, 1, 2].map((n): number =>
      1 - Math.abs(draw(`repeat.amplitude.${n}`) - 1),
    );
    const turns: readonly number[] = amplitudes.map(
      (_amplitude, n): number => (bounds[n]! + bounds[n + 1]!) / 2,
    );
    function swing(t: number): number {
      const cycle: number = bounds.findIndex((bound): boolean => t < bound) - 1;
      const phase: number =
        (t - bounds[cycle]!) / (bounds[cycle + 1]! - bounds[cycle]!);
      const u: number = 2 * Math.min(phase, 1 - phase);
      return amplitudes[cycle]! * u ** 3 * (10 - 15 * u + 6 * u * u);
    }
    assert.ok(turns.every((t, n): boolean =>
        vclose(palm(waved(t)).point, segment(amplitudes[n]!), FIT),
      ) &&
        [0.7, 1.3, 1.9].every((t): boolean =>
          vclose(
            palm(waved(t)).point,
            segment(swing(t)),
            AutoMovieEngineFilmTolerance.REFINEMENT,
          ),
        ) &&
        [0.3, ...bounds, 2.4].every((t: number): boolean =>
          vclose(palm(waved(t)).point, A.point, FIT),
        ), "the palm follows the stroke from the held place");

    // 2. Events, claims and draws.
    assert.ok(between.events.length === 3 &&
        between.events.every(
          (e, n: number) =>
            e.name === `w${n + 1}` && Math.abs(e.time - turns[n]!) < 1e-12,
        ) &&
        between.tracks.some((track) => track.type === "limb" && track.limb === "rightArm") &&
        between.claims.length === 0 &&
        (between.variations ?? []).length === 6, "the events sit at the turns and the part claims nothing");

    // 3. A twist about the palm's normal.
    const twisted = act(
      requireMotionValue(AutoMovieMotionHumanRepeat.of(context, {
        phases,
        stroke: {
          type: "twist",
          effector: { type: "hand", side: "right" },
          angle: 30,
        },
        count: 3,
        start: "wave",
        end: "rest",
      })),
    );
    const normal: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(A.normal);
    const turnAboutNormal = AutoMovieEngineQuaternion.prepareAxisAngle(normal);
    assert.ok(turns.every((t: number, n: number): boolean => {
        const posed = bones(twisted(t));
        const turn = turnAboutNormal(30 * amplitudes[n]!);
        const want = AutoMovieEngineQuaternion.multiply(
          turn,
          bones(held)[AutoMovieEngineBoneIndex.rightHand]!.worldRotation,
        );
        const got = posed[AutoMovieEngineBoneIndex.rightHand]!.worldRotation;
        return (
          vclose(surface(posed).point, A.point, FIT) &&
          Math.abs(
            got.x * want.x + got.y * want.y + got.z * want.z + got.w * want.w,
          ) >
            1 - 1e-9
        );
      }), "a twist keeps the palm and turns the hand about its normal");
  });
});

/**
 * `AutoMovieMotionHumanRepeat` nods a head by a joint stroke, paces a stroke
 * by its excursion and names where a stroke starts.
 *
 * On a 2 s still base whose neck holds 5 degrees of flexion, a nod of three
 * cycles runs from 0.4 s to 1.6 s.
 *
 * Scenarios:
 *
 * 1. The neck's flexion is 5 plus 15 times the stroke's swing at every second:
 *    5 at each cycle's ends and before and after the window, up to 20 at each
 *    turn; events `nod1` to `nod3` sit at the turns as shares of 2 s.
 * 2. `length` of three slides of 0.14 m at the defaults' 0.588 m/s is
 *    3 · 2 · 0.14 / 0.588 s; of a between stroke over two world points 0.3 m
 *    apart at 0.5 m/s, 4 · 2 · 0.3 / 0.5 s.
 * 3. `start` of a between stroke is its first goal's target, and of a slide
 *    its goal.
 * 4. A twist's length and start, a pace of 0, and a window that does not move
 *    forward are refused on `stroke`, `speed` and `to`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the nod, its events, the paces, the starts and the refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Composes an act with the joint stroke and reads its neck, and calls length and start on stated strokes.
 * @evidence contracts/development/testing.md#independent-expectations The neck is the base plus the stroke's swing times the nod; the lengths are cycles times the excursion out and back over the pace.
 */
describe("repeat joint", () => {
  /** The nod's neck flexion at each cycle's turn, degrees. */
  const NOD: number = 15;

  test("`AutoMovieMotionHumanRepeat` nods a head by a joint stroke, paces a stroke by its excursion and names where a stroke starts", async () => {
    const body = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext<object> = motionActionContext(
      body,
      {},
    );
    const posture: IAutoMovieMotionHumanPosture = {
      root: { x: 0, y: 0.9, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: { neck: [5, 0, 0] },
      limbs: {},
    };
    const base = preparedMotion.part();
    const phases: IAutoMovieMotionHumanPhases<"lead" | "nod" | "rest" | "start" | "end"> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "lead", length: 0.4, fixed: true },
          { name: "nod", length: 1.2, fixed: true },
          { name: "rest", length: 0.4, fixed: true },
        ],
      }));
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanRepeat.of(context, {
      phases,
      stroke: { type: "joint", angles: { neck: [NOD, 0, 0] } },
      count: 3,
      start: "nod",
      end: "rest",
      events: "nod",
    }));
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [part],
    }));
    const clock: IHumanStrokeClock = requireMotionValue(humanStrokeClock(context, {
      count: 3,
      start: 0.4,
      end: 1.6,
    }));

    const readClock = prepareHumanStrokeAt(clock);
    const evaluate = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    const read = (time: number) => evaluate(time, [], undefined, posture);
    // 1. The neck and the events.
    assert.ok([0.2, 0.4, 0.55, 0.8, 1.1, 1.45, 1.6, 1.9].every((t: number): boolean =>
        nclose(
          read(t).joints.neck![0],
          5 + NOD * readClock(t).swing,
          1e-9,
        ),
      ) &&
        clock.amplitudes.every((a: number, n: number): boolean =>
          nclose(
            read((clock.bounds[n]! + clock.bounds[n + 1]!) / 2).joints
              .neck![0],
            5 + NOD * a,
            1e-9,
          ),
        ), "the neck nods by the swing over its base");
    assert.ok(part.events.length === 3 &&
        part.events.every(
          (e, n: number): boolean =>
            e.name === `nod${n + 1}` &&
            nclose(e.time, (clock.bounds[n]! + clock.bounds[n + 1]!) / 2, 1e-12),
        ), "the events sit at the turns");

    // 2. Paces.
    const world = (x: number) =>
      ({
        type: "world",
        transform: {
          position: { x, y: 1, z: 0.4 },
          rotation: AutoMovieEngineQuaternion.identity(),
        },
      }) as const;
    assert.ok(nclose(
        requireMotionValue(AutoMovieMotionHumanRepeat.length(context, {
          stroke: { type: "slide", goal: world(0), along: { x: 1, y: 0, z: 0 }, travel: 0.14 },
          count: 3,
        })),
        (3 * 2 * 0.14) / (2 * 0.14 * 2.1),
        1e-12,
      ) &&
        nclose(
          requireMotionValue(AutoMovieMotionHumanRepeat.length(context, {
            stroke: {
              type: "between",
              from: { effector: { type: "hand", side: "right" }, target: world(0) },
              to: { effector: { type: "hand", side: "right" }, target: world(0.3) },
            },
            count: 4,
            speed: 0.5,
          })),
          (4 * 2 * 0.3) / 0.5,
          1e-12,
        ), "a stroke lasts its cycles' excursions out and back over the pace");

    // 3. Starts.
    const between = {
      type: "between",
      from: { effector: { type: "hand", side: "right" }, target: world(0) },
      to: { effector: { type: "hand", side: "right" }, target: world(0.3) },
    } as const;
    assert.ok(requireMotionValue(AutoMovieMotionHumanRepeat.start(context, { stroke: between })) ===
        between.from.target &&
        JSON.stringify(
          requireMotionValue(AutoMovieMotionHumanRepeat.start(context, {
            stroke: { type: "slide", goal: world(0.1), along: "line", travel: 0.1 },
          })),
        ) === JSON.stringify(world(0.1)), "a stroke starts at its first goal");

    // 4. Refusals.
    function refused(axis: string, run: () => Parameters<typeof readMotionFinding>[0]): boolean {
      return readMotionFinding(run()).axis === axis;
    }
    const twist = {
      type: "twist",
      effector: { type: "hand", side: "right" },
      angle: 40,
    } as const;
    assert.ok(refused("stroke", () =>
        AutoMovieMotionHumanRepeat.length(context, { stroke: twist, count: 2 }),
      ) &&
        refused("stroke", () =>
          AutoMovieMotionHumanRepeat.start(context, { stroke: twist }),
        ) &&
        refused("speed", () =>
          AutoMovieMotionHumanRepeat.length(context, {
            stroke: { type: "slide", goal: world(0), along: { x: 1, y: 0, z: 0 }, travel: 0.1 },
            count: 2,
            speed: 0,
          }),
        ) &&
        refused("end", () =>
          AutoMovieMotionHumanRepeat.of(context, {
            phases,
            stroke: { type: "joint", angles: { neck: [NOD, 0, 0] } },
            count: 2,
            start: "rest",
            end: "nod",
          }),
        ), "a twist's pace and start, a zero pace and a still window are refused");
  });
});

/**
 * A joint orbit reaches both angle sets and returns smoothly to its base.
 *
 * Scenarios:
 *
 * 1. Varied cycles reach both offsets in order, including an orbit-only bone.
 * 2. The neck moves through the first offset and rests at cycle boundaries.
 *
 */
describe("repeat joint orbit", () => {
  test("A joint orbit reaches both angle sets and returns smoothly to its base", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const beneath: IAutoMovieMotionHumanPosture = {
      root: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: { neck: [3, 1, 0], leftShoulder: [1, 0, 0] },
      limbs: {},
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { posture: beneath },
    );
    const phases: IAutoMovieMotionHumanPhases<
      "lead" | "roll" | "hold" | "start" | "end"
    > = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "lead", length: 0.25, fixed: true },
        { name: "roll", length: 3, fixed: true },
        { name: "hold", length: 0.25, fixed: true },
      ],
    }));
    const count: number = 3;
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanRepeat.of(
      context,
      {
        phases,
        stroke: {
          type: "joint",
          angles: { neck: [6, 0, 0] },
          orbit: { neck: [0, 4, 0], leftShoulder: [3, 0, 0] },
        },
        count,
        start: "roll",
        end: "hold",
        envelope: "sine2",
        events: "rollPeak",
      },
    ));
    const plan: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: preparedMotion.part(),
        parts: [part],
      }));
    const evaluate: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    const read = (t: number): readonly number[] => {
      const joints: IAutoMovieMotionHumanPosture["joints"] = evaluate(
        t,
        [],
        undefined,
        beneath,
      ).joints;
      return [joints.neck![0], joints.neck![1], joints.leftShoulder![0]];
    };
    const draw = (key: string): number =>
      part.variations.find(
        (use: IAutoMovieMotionHumanVariation.IUse): boolean => use.key === key,
      )!.value;
    const periods: number[] = Array.from({ length: count }, (_, n: number) =>
      draw(`repeat.period.${n}`),
    );
    const total: number = periods.reduce((sum, period) => sum + period, 0);
    const start: number = phases.time("roll");
    const end: number = phases.time("hold");
    const epsilon: number = 1e-8; // degrees for poses, seconds for events
    const dt: number = 1e-5; // seconds
    const rateTolerance: number = 0.01; // degrees per second
    const matches = (
      actual: readonly number[],
      expected: readonly number[],
    ): boolean => actual.every((value, i) =>
      nclose(value, expected[i]!, epsilon),
    );
    const joins: number[] = [start];
    for (const [n, period] of periods.entries()) {
      const begin: number = joins[n]!;
      const finish: number =
        n === count - 1 ? end : begin + ((end - start) * period) / total;
      joins.push(finish);
      const span: number = finish - begin;
      const opposite: number = begin + 0.25 * span;
      const first: number = begin + 0.5 * span;
      const second: number = begin + 0.75 * span;
      const amplitude: number =
        (1 - Math.abs(draw(`repeat.amplitude.${n}`) - 1)) *
        Math.sin((Math.PI * (n + 0.5)) / count) ** 2;
      assert.ok(matches(read(opposite), [3, 1 - 4 * amplitude, 1 - 3 * amplitude]) &&
          matches(read(first), [3 + 6 * amplitude, 1, 1]) &&
          matches(read(second), [3, 1 + 4 * amplitude, 1 + 3 * amplitude]), `cycle ${n + 1} passes both offsets a quarter cycle apart`);
      assert.ok(part.events[n]?.name === `rollPeak${n + 1}` &&
          nclose(part.events[n]!.time, first, epsilon) &&
          (read(first + dt)[1]! - read(first - dt)[1]!) / (2 * dt) > rateTolerance, `cycle ${n + 1} names and moves through its midcycle offset`);
    }
    for (const [n, time] of joins.entries()) {
      const at: readonly number[] = read(time);
      const before: readonly number[] = read(time - dt);
      const after: readonly number[] = read(time + dt);
      assert.ok(matches(at, [3, 1, 1]) &&
          at.every(
            (value: number, i: number): boolean =>
              nclose((value - before[i]!) / dt, 0, rateTolerance) &&
              nclose((after[i]! - value) / dt, 0, rateTolerance),
          ), `boundary ${n + 1} restores the underlying pose at zero rate`);
    }
  });
});

/**
 * A meeting stroke (a handshake's pump): each role's contact frame centred
 * on the joined contact by the amplitude's sine along world up, on one clock
 * every role shares.
 *
 * Scenarios, over a reader that places the wrist on each goal's origin, for
 * two roles of one shared meeting:
 *
 * 1. The clock is shared: a novice's and an elite's acts, with different
 *    performers and seeds, lay the same equal cycles, read no draw, and lift
 *    their contacts by the same amount at every second, so the joined hands
 *    move as one.
 * 2. The lift is the amplitude times the sine of equal cycles: 0 at every
 *    bound, the amplitude a quarter in and its opposite three quarters in,
 *    and only along world up.
 * 3. Events `pump<n>` lie at the turns of the equal cycles.
 * 4. `start` is the role's contact frame, and `length` paces the amplitude
 *    out and back per cycle.
 * 5. A performer the meeting places in no role is refused on
 *    `stroke.meeting` with `participant`, and a stroke with no point on
 *    `effector`.
 * 6. Standing partners 0.6 m apart share a 25 mm pump about the joined
 *    contact within both wrist spans, at its bounds and both extremes. A shoulder gap between the reserved and unreserved limits
 *    is refused with the reserved limit reported.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the shared clock, the lift, the events, the start, the length and the refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares meeting strokes through the generator and the public Repeat members on two performers' contexts. Resolves the handshake through Meeting.share and reads both real wrist goals.
 * @evidence contracts/development/testing.md#independent-expectations Computes the sine lifts, the reserved shoulder gap from the waist plane's intersection with each reach sphere, and the span of each two-link wrist chain.
 */
describe("repeat meeting", () => {
  /** The window: four pumps from 1 s to 3 s. */
  const AT: number = 1;

  const UNTIL: number = 3;

  const COUNT: number = 4;

  /** The pump's travel along world up at each turn, metres. */
  const AMPLITUDE: number = 0.04;

  /** Check the standing handshake's placement and wrist goals. */
  function checkHandshakeReserve(body: IAutoMovieMotionHumanBody): void {
    interface IHandshaker {
      context: IAutoMovieMotionHumanActionContext;
      role: IAutoMovieMotionMeetingRole;
      shoulder: IAutoMovieVector3;
    }
    function partner(name: string, z: number, yaw: number): IHandshaker {
      const context: IAutoMovieMotionHumanActionContext = motionActionContext(
        body,
        {},
        { subject: name, at: { x: 0, y: 0, z }, yaw },
      );
      const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
        context.entry.pose,
      );
      return {
        context,
        role: { name, subject: name, body, posture: context.entry.posture, bones },
        shoulder: bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition,
      };
    }
    function share(
      own: IHandshaker,
      other: IHandshaker,
    ): ReturnType<typeof AutoMovieMotionHumanMeeting.share> {
      return AutoMovieMotionHumanMeeting.share(
        {
          ...own.context,
          meeting: (kind: Parameters<typeof prepareMotionMeeting>[0]): ReturnType<ReturnType<typeof prepareMotionMeeting>> =>
            prepareMotionMeeting(kind)([own.role, other.role], { start: 0 }),
        },
        {
          kind: "handshake",
          roles: [own.role, other.role].map(({ name, subject }: IAutoMovieMotionMeetingRole): IAutoMovieMotionHumanMeeting.IShareRole => ({
            name,
            subject,
            side: "right" as const,
          })),
        },
      );
    }
    const amplitude: number = 0.025;
    const gap: number = 0.6;
    const a: IHandshaker = partner("initiator", 0, 0);
    const b: IHandshaker = partner("responder", gap, 180);
    const wristSpan: number = body.measure.upperArm + body.measure.forearm;
    const band: number =
      body.measure.waistHeight +
      (a.role.posture.root.y + b.role.posture.root.y) / 2;
    const span: number = wristSpan + body.measure.hand / 2;
    function floorSpan(radius: number): number {
      return [a, b].reduce(
        (sum, { shoulder }): number =>
          sum + Math.sqrt(radius ** 2 - (band - shoulder.y) ** 2),
        0,
      );
    }
    const maximum: number = floorSpan(span - amplitude);
    const excess: number = (maximum + floorSpan(span)) / 2;
    const delta: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      b.shoulder,
      a.shoulder,
    );
    const far: IHandshaker = partner(
      "responder",
      gap + Math.sqrt(excess ** 2 - delta.x ** 2) - delta.z,
      180,
    );
    const distant: ReturnType<typeof share> = share(a, far);
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(distant);
    assert.equal(distant.value, null);
    assert.ok(refused.kind === "reach" &&
        refused.axis === "roles" &&
        refused.feasible?.kind === "range" &&
        refused.feasible.maximum !== null &&
        nclose(refused.feasible.maximum, maximum, 1e-12), "a gap inside the unreserved span exceeds the handshake's reserved limit");

    const initiator: IAutoMovieMotionHumanMeeting.IShared = requireMotionValue(share(a, b));
    const responder: IAutoMovieMotionHumanMeeting.IShared = requireMotionValue(share(b, a));
    const point: IAutoMovieVector3 = initiator.frames.initiator!.position;
    for (const [own, meeting] of [
      [a, initiator],
      [b, responder],
    ] as const) {
      assert.deepEqual(amplitude, meeting.amplitude, "the meeting gives each role the 25 mm pump reserve");
      const start: number = meeting.time;
      const end: number = meeting.meeting.instants.relax;
      const { hold }: IHumanStrokeStroked = requireMotionValue(humanStrokeArm(own.context, {
        stroke: { type: "meeting", meeting, amplitude: -meeting.amplitude! },
        effector: { type: "hand", side: "right" },
        count: 1,
        start,
        end,
        reader: (goal: IAutoMovieMotionHumanEffectorGoal): ReturnType<typeof prepareHumanReachTrajectoryArmResult> =>
          prepareHumanReachTrajectoryArmResult(own.context, {
            side: "right",
            goal,
            shape: "relaxed",
            opening: start,
            contact: start,
            back: 0,
            uses: [],
            variations: [],
          }),
      }));
      // The palm pumps along world up about the joined contact by the
      // stroke's signed amplitude times the sine of the cycle's ratio
      // (`prepareStrokeRead`): -25 mm a quarter in, +25 mm three quarters in.
      const span: number = end - start;
      const keys: readonly (readonly [number, number])[] = [
        [start, point.y],
        [start + span / 4, point.y - amplitude],
        [start + span / 2, point.y],
        [start + (3 * span) / 4, point.y + amplitude],
        [end, point.y],
      ];
      for (const [time, y] of keys) {
        const wrist: IAutoMovieHumanLimbGoal = hold.read(
          own.context.entry.posture,
          time,
        );
        const palm: IAutoMovieVector3 = AutoMovieEngineVector3.add(
          wrist.point,
          AutoMovieEngineQuaternion.rotateVector(
            wrist.rotation!,
            body.surfaces.sockets.palmRight.point,
          ),
        );
        assert.ok(vclose(palm, { ...point, y }, 1e-12) &&
            AutoMovieEngineVector3.distance(own.shoulder, wrist.point) <= wristSpan, `${own.role.name} can reach the shared pump at ${time} s`);
      }
    }
  }

  test("A meeting stroke (a handshake's pump): each role's contact frame centred on the joined contact by the amplitude's sine along world up, on one clock every role shares", async () => {
    const body = await humanFixtureBody("m-average");
    const contextOf = (
      subject: string,
      level: "novice" | "elite",
    ): IAutoMovieMotionHumanActionContext<object> => ({
      ...motionActionContext(body, {}, { subject }),
      skill: humanSkillResolve({ type: "level", level }, subject),
    });
    const giver = contextOf("a", "novice");
    const taker = contextOf("b", "elite");
    const frame = (x: number): IAutoMovieRigidTransform => ({
      position: { x, y: 1.0, z: 0.3 },
      rotation: AutoMovieEngineQuaternion.identity(),
    });
    const shared: IAutoMovieMotionHumanMeeting.IShared = {
      meeting: {
        kind: "handshake",
        frame: { origin: { x: 0, y: 0, z: 0 }, yaw: 0 },
        contacts: {},
        instants: { ready: 0.8, stroke: 1, relax: 3 },
        roles: [
          { name: "giver", subject: "a" },
          { name: "taker", subject: "b" },
        ],
        solid: true,
      },
      frames: { giver: frame(0.02), taker: frame(-0.02) },
      time: AT,
    };
    const stroke: IAutoMovieMotionHumanRepeatMeeting = {
      type: "meeting",
      meeting: shared,
      amplitude: AMPLITUDE,
    };
    const reader = (context: IAutoMovieMotionHumanActionContext<object>): IHumanStrokeArm["reader"] =>
      (goal: IAutoMovieMotionHumanEffectorGoal): ReturnType<IHumanStrokeArm["reader"]> => ({
        success: true,
        value: (_posture: IAutoMovieMotionHumanPosture, seconds: number): IAutoMovieHumanLimbGoal => {
          const point: IAutoMovieVector3 = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(context, { target: goal.target })(seconds)).position;
          return { point, bend: { x: point.x, y: point.y - 0.3, z: point.z } };
        },
      });
    const prepare = (context: IAutoMovieMotionHumanActionContext<object>) =>
      humanStrokeArm(context, {
        stroke,
        effector: { type: "hand", side: "right" },
        count: COUNT,
        start: AT,
        end: UNTIL,
        events: "pump",
        reader: reader(context),
      });
    const a: IHumanStrokeStroked = requireMotionValue(prepare(giver));
    const b: IHumanStrokeStroked = requireMotionValue(prepare(taker));
    const lift = (
      stroked: typeof a,
      context: IAutoMovieMotionHumanActionContext<object>,
      origin: IAutoMovieVector3,
      t: number,
    ): IAutoMovieVector3 =>
      AutoMovieEngineVector3.subtract(
        stroked.hold.read(context.entry.posture, t).point,
        origin,
      );
    // The centred pump (`IOpenPalmPump`): a sine on the equal cycles, at rest
    // on the clasp at every cycle bound, its extremes at each quarter.
    const centred = (t: number): number => {
      if (t <= AT || t >= UNTIL) return 0;
      const period: number = (UNTIL - AT) / COUNT;
      const share: number = ((t - AT) % period) / period;
      return Math.sin(2 * Math.PI * share);
    };
    const times: number[] = [0.5, 1, 1.13, 1.25, 1.61, 2, 2.37, 2.75, 3, 3.4];

    // 1. One clock for both roles.
    assert.ok(times.every((t: number): boolean =>
        vclose(
          lift(a, giver, shared.frames.giver!.position, t),
          lift(b, taker, shared.frames.taker!.position, t),
          1e-12,
        ),
      ) &&
        a.variations.length === 0 &&
        b.variations.length === 0, "both roles lift their contacts alike on one clock, no draw read");

    // 2. The lift.
    assert.ok(times.every((t: number): boolean =>
        vclose(
          lift(a, giver, shared.frames.giver!.position, t),
          { x: 0, y: AMPLITUDE * centred(t), z: 0 },
          1e-12,
        ),
      ) &&
        [1.125, 1.625, 2.125, 2.625].every((t: number): boolean =>
          nclose(lift(a, giver, shared.frames.giver!.position, t).y, AMPLITUDE, 1e-12),
        ) &&
        [1.375, 1.875, 2.375, 2.875].every((t: number): boolean =>
          nclose(lift(a, giver, shared.frames.giver!.position, t).y, -AMPLITUDE, 1e-12),
        ), "the lift is the amplitude's centred sine on equal cycles, along up");

    // 3. Events at the turns.
    assert.ok(a.events.length === COUNT &&
        a.events.every(
          (e, n: number): boolean =>
            e.name === `pump${n + 1}` &&
            nclose(e.time, AT + ((UNTIL - AT) / COUNT) * (n + 0.5), 1e-12),
        ), "events lie at the equal cycles' turns");

    // 4. Start and length.
    const speed: number = 0.5;
    assert.ok(vclose(
        requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(taker, { target: requireMotionValue(AutoMovieMotionHumanRepeat.start(taker, { stroke })) })(0)).position,
        shared.frames.taker!.position,
        1e-12,
      ) &&
        nclose(
          requireMotionValue(AutoMovieMotionHumanRepeat.length(giver, {
            stroke,
            count: COUNT,
            speed,
          })),
          (COUNT * 2 * AMPLITUDE) / speed,
          1e-12,
        ), "a meeting stroke starts at the role's contact and is paced by its amplitude");

    // 5. Refusals.
    const stranger = contextOf("c", "elite");
    const outside: IAutoMovieMotionError = readMotionFinding(prepare(stranger));
    assert.ok(outside?.kind === "participant" &&
        outside.axis === "stroke.meeting" &&
        readMotionFinding(humanStrokeArm(giver, {
            stroke,
            count: COUNT,
            start: AT,
            end: UNTIL,
            reader: reader(giver),
          }))?.axis === "effector", "a performer in no role and a pointless stroke are refused");

    checkHandshakeReserve(body);
  });
});
