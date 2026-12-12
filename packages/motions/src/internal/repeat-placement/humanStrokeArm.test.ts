import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanMeeting, IAutoMovieHumanLimbGoal, IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanEffectorGoal, IAutoMovieMotionHumanPosture, IAutoMovieMotionHumanRepeatBetween, IAutoMovieVector3, IAutoMovieMotionFrameTarget, IAutoMovieMotionHumanRepeatTrace, IAutoMovieQuaternion } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { humanStrokeArm } from "./humanStrokeArm";

import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import { AutoMovieMotionHumanFrame } from "../../index";
import { HUMAN_VARIATION_DRAW_TRUNCATE } from "../seeded-variation/HUMAN_VARIATION_DRAW_TRUNCATE";
import type { IHumanStrokeArm } from "./IHumanStrokeArm";
import type { IHumanStrokeClock } from "./IHumanStrokeClock";
import type { IHumanStrokeStroked } from "./IHumanStrokeStroked";
import { humanStrokeClock } from "./humanStrokeClock";
import { humanStrokeDecisive } from "./humanStrokeDecisive";
import { humanStrokeSide } from "./humanStrokeSide";
import { prepareHumanStrokeAt } from "./prepareHumanStrokeAt";
import { resolve as humanSkillResolve } from "../striking-timing/human-skill/resolve";
import { AutoMovieMotionHumanRepeat } from "../../authoring/AutoMovieMotionHumanRepeat";
describe("humanStrokeArm", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };

  test("uses equal un-scattered shared cycle bounds on meeting strokes and varied cycle bounds on individual strokes", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {}, { subject: "a", seed: "stroke-arm" });
    const roleFrame = { position: { x: 0, y: 1.0, z: 0.35 }, rotation: identity };
    const shared: IAutoMovieMotionHumanMeeting.IShared = {
      meeting: {
        kind: "handshake",
        frame: { origin: { x: 0, y: 0, z: 0.35 }, yaw: 0 },
        contacts: { first: { x: 0, y: 1.0, z: 0 } },
        instants: { ready: 0.2, stroke: 0.4, relax: 1.6 },
        roles: [{ name: "first", subject: "a" }],
        solid: true,
      },
      frames: { first: roleFrame },
      time: 0.4,
    };

    const baseGoal = {
      point: { x: -0.2, y: 1.0, z: 0.35 },
      rotation: identity,
      bend: { x: -0.35, y: 0.9, z: 0.15 },
    };
    const meetingStroked: IHumanStrokeStroked = requireMotionValue(humanStrokeArm(ctx, {
      stroke: { type: "meeting", meeting: shared, amplitude: 0.1 },
      effector: { type: "hand", side: "right", surface: "palm" },
      count: 2,
      start: 0.4,
      end: 1.6,
      events: "pump",
      base: () => baseGoal,
      reader: (): ReturnType<IHumanStrokeArm["reader"]> => ({ success: true, value: (): IAutoMovieHumanLimbGoal => baseGoal }),
    }));

    // Shared meeting strokes divide [0.4, 1.6] into exact equal halves [0.4, 1.0, 1.6] with zero variations.
    assert.deepEqual(meetingStroked.clock.bounds, [0.4, 1.0, 1.6]);
    assert.deepEqual(meetingStroked.variations, []);
    assert.deepEqual(
      meetingStroked.events.map((e) => [e.name, Number(e.time.toFixed(6))]),
      [
        ["pump1", 0.7],
        ["pump2", 1.3],
      ],
    );
    // Centred sine on cycle 1 ([0.4, 1.0]): +amplitude at quarter-cycle (0.55),
    // 0 at midpoint (0.7), -amplitude at three-quarters (0.85), 0 at start (0.4).
    const atApex = meetingStroked.hold.read(ctx.entry.posture, 0.55);
    const atMid = meetingStroked.hold.read(ctx.entry.posture, 0.7);
    const atTrough = meetingStroked.hold.read(ctx.entry.posture, 0.85);
    assert.ok(nclose(atApex.point.y - baseGoal.point.y, 0.1, 1e-9));
    assert.ok(nclose(atMid.point.y - baseGoal.point.y, 0, 1e-9));
    assert.ok(nclose(atTrough.point.y - baseGoal.point.y, -0.1, 1e-9));
    assert.ok(vclose(meetingStroked.hold.read(ctx.entry.posture, 0.4).point, baseGoal.point, 1e-9));
  });
});

/**
 * The stroke generator behind `AutoMovieMotionHumanRepeat.of` and the reach
 * stroke stage: its clock, its swing, its varied cycles and its arm path.
 *
 * Scenarios:
 *
 * 1. The cycles fill the window exactly, in order, and each swings out and
 *    back: 0 at its ends, its amplitude at its middle, the minimum-jerk share
 *    of each half between.
 * 2. Every amplitude lies in (0, 1]: the scatter only shortens the stroke,
 *    within the draw's truncation times the skill's coefficient of variation
 *    (12 % for a novice, 3 % for an elite); over 40 cycles the elite's stay
 *    nearer the nominal stroke than the novice's.
 * 3. The `sine2` envelope scales cycle n by sin²(π(n + ½)/count).
 * 4. A between stroke over a reader that places the wrist on each target's
 *    origin moves the wrist from A toward B by each cycle's swing; a slide
 *    along +X of a world goal by 0.14 m moves it along that line.
 * 5. Events `cut<n>` (n from 1) lie at each cycle's turn, and at its end for a
 *    pivot.
 * 6. The same occurrence draws the same cycles whatever the order seconds are
 *    read in.
 * 7. A count of 2.5 or 0 is refused on `count`, a window that does not move
 *    forward on `until`, and a slide with no point on `effector`.
 * 8. A foot strokes between two goals on its own side, and a pivot by a foot
 *    is refused on `effector`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the clock, the swing, the scatter, the envelope, the paths, the events, order independence and the refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares strokes through the generator on performers' contexts and reads their clocks, reads and events.
 * @evidence contracts/development/testing.md#independent-expectations Expected shares are the minimum-jerk polynomial and sin², the expected wrist the targets blended by hand, the bounds the truncated coefficients of variation.
 */
describe("repeated between stroke", () => {
  /** The window: four cycles from 0.5 s to 2.5 s. */
  const AT: number = 0.5;

  const UNTIL: number = 2.5;

  const COUNT: number = 4;

  /** The between stroke's two world points, metres. */
  const A: IAutoMovieVector3 = { x: 0.2, y: 1.1, z: 0.4 };

  const B: IAutoMovieVector3 = { x: -0.1, y: 1.3, z: 0.45 };

  test("fills the window with varied swing cycles and moves the effector between its goals", async () => {
    const body = await humanFixtureBody("m-average");
    const contextAt = (
      level: "novice" | "elite",
    ): IAutoMovieMotionHumanActionContext<object> => ({
      ...motionActionContext(body, {}),
      skill: humanSkillResolve({ type: "level", level }, "unit"),
    });
    const novice = contextAt("novice");
    const elite = contextAt("elite");
    const jerk = (u: number): number => u * u * u * (10 - 15 * u + 6 * u * u);

    // 1. The clock and the swing.
    const clock: IHumanStrokeClock = requireMotionValue(humanStrokeClock(novice, {
      count: COUNT,
      start: AT,
      end: UNTIL,
    }));
    const readClock = prepareHumanStrokeAt(clock);
    assert.ok(clock.bounds.length === COUNT + 1 &&
        clock.bounds[0] === AT &&
        clock.bounds[COUNT] === UNTIL &&
        clock.bounds.every(
          (b: number, i: number): boolean => i === 0 || b > clock.bounds[i - 1]!,
        ), "the cycles fill the window in order");
    assert.ok(clock.amplitudes.every((amplitude: number, n: number): boolean => {
        const start: number = clock.bounds[n]!;
        const end: number = clock.bounds[n + 1]!;
        const at = (u: number): number =>
          readClock(start + (end - start) * u).swing;
        return (
          nclose(at(0), 0, 1e-12) &&
          nclose(at(0.5), amplitude, 1e-12) &&
          nclose(at(0.2), amplitude * jerk(0.4), 1e-12) &&
          nclose(at(0.85), amplitude * jerk(0.3), 1e-12)
        );
      }) &&
        readClock(0.1).swing === 0 &&
        readClock(3).swing === 0, "each cycle swings out and back by the minimum-jerk share");

    // 2. The scatter only shortens, less for an elite.
    const spread = (c: IHumanStrokeClock): number =>
      Math.max(...c.amplitudes.map((a: number) => 1 - a));
    function many(context: IAutoMovieMotionHumanActionContext<object>): IHumanStrokeClock {
      return requireMotionValue(humanStrokeClock(context, { count: 40, start: 0, end: 20 }));
    }
    const loose: IHumanStrokeClock = many(novice);
    const tight: IHumanStrokeClock = many(elite);
    assert.ok([loose, tight].every((c) =>
        c.amplitudes.every((a: number) => a > 0 && a <= 1),
      ) &&
        spread(tight) <= HUMAN_VARIATION_DRAW_TRUNCATE * 0.03 + 1e-12 &&
        spread(loose) <= HUMAN_VARIATION_DRAW_TRUNCATE * 0.12 + 1e-12 &&
        spread(tight) < spread(loose), "amplitudes lie in (0, 1], the elite nearer the nominal stroke");

    // 3. The envelope.
    const shaped: IHumanStrokeClock = requireMotionValue(humanStrokeClock(elite, {
      count: COUNT,
      start: AT,
      end: UNTIL,
      envelope: "sine2",
    }));
    const flat: IHumanStrokeClock = requireMotionValue(humanStrokeClock(elite, {
      count: COUNT,
      start: AT,
      end: UNTIL,
    }));
    assert.ok(shaped.amplitudes.every((a: number, n: number): boolean =>
        nclose(
          a,
          flat.amplitudes[n]! * Math.sin((Math.PI * (n + 0.5)) / COUNT) ** 2,
          1e-12,
        ),
      ), "the sine2 envelope scales each cycle");

    // 4. The between and slide paths over a reader that puts the wrist on the
    // target's origin.
    const reader =
      (context: IAutoMovieMotionHumanActionContext<object>): IHumanStrokeArm["reader"] =>
      (goal: IAutoMovieMotionHumanEffectorGoal): ReturnType<IHumanStrokeArm["reader"]> => {
        const frame: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> = AutoMovieMotionHumanFrame.prepareAt(context, {
          target: goal.target,
        });
        return { success: true, value: (
          _posture: IAutoMovieMotionHumanPosture,
          time: number,
        ): IAutoMovieHumanLimbGoal => {
          const point: IAutoMovieVector3 = requireMotionValue(frame(time)).position;
          return { point, bend: { x: point.x, y: point.y - 0.3, z: point.z } };
        } };
      };
    const world = (p: IAutoMovieVector3) =>
      ({
        type: "world",
        transform: { position: p, rotation: AutoMovieEngineQuaternion.identity() },
      }) as const;
    const between: IAutoMovieMotionHumanRepeatBetween = {
      type: "between",
      from: { effector: { type: "hand", side: "right" }, target: world(A) },
      to: { effector: { type: "hand", side: "right" }, target: world(B) },
    };
    const stroked: IHumanStrokeStroked = requireMotionValue(humanStrokeArm(elite, {
      stroke: between,
      count: COUNT,
      start: AT,
      end: UNTIL,
      events: "cut",
      reader: reader(elite),
    }));
    const timing: IHumanStrokeClock = requireMotionValue(humanStrokeClock(elite, {
      count: COUNT,
      start: AT,
      end: UNTIL,
    }));
    const readTiming = prepareHumanStrokeAt(timing);
    const segment = AutoMovieEngineVector3.prepareLerp(A, B);
    const posture: IAutoMovieMotionHumanPosture = elite.entry.posture;
    assert.ok([0.5, 0.9, 1.37, 2.2, 2.5].every((t: number): boolean =>
        vclose(
          stroked.hold.read(posture, t).point,
          segment(readTiming(t).swing),
          1e-12,
        ),
      ) &&
        stroked.hold.start === AT &&
        stroked.hold.end === UNTIL, "a between stroke moves the wrist from A toward B by the swing");
    const slid: IHumanStrokeStroked = requireMotionValue(humanStrokeArm(elite, {
      stroke: {
        type: "slide",
        goal: world(A),
        along: { x: 2, y: 0, z: 0 },
        travel: 0.14,
      },
      effector: { type: "hand", side: "right" },
      count: COUNT,
      start: AT,
      end: UNTIL,
      reader: reader(elite),
    }));
    assert.ok([0.7, 1.5, 2.3].every((t: number): boolean =>
        vclose(
          slid.hold.read(posture, t).point,
          AutoMovieEngineVector3.add(A, {
            x: 0.14 * readTiming(t).swing,
            y: 0,
            z: 0,
          }),
          1e-12,
        ),
      ), "a slide moves the wrist along its line by its travel times the swing");

    // 5. Events.
    assert.ok(stroked.events.length === COUNT &&
        stroked.events.every(
          (e, n: number): boolean =>
            e.name === `cut${n + 1}` &&
            nclose(e.time, (timing.bounds[n]! + timing.bounds[n + 1]!) / 2, 1e-12),
        ) &&
        humanStrokeDecisive({ type: "pivot", goal: world(A), about: "wrist", angle: 30 }, timing)
          .every((s: number, n: number) => s === timing.bounds[n + 1]), "events lie at each cycle's turn, at its end for a pivot");

    // 6. Order independence.
    const times: number[] = [0.6, 1.1, 1.8, 2.4];
    const forward: string[] = times.map((t: number) =>
      JSON.stringify(stroked.hold.read(posture, t)),
    );
    const again: IHumanStrokeStroked = requireMotionValue(humanStrokeArm(elite, {
      stroke: between,
      count: COUNT,
      start: AT,
      end: UNTIL,
      reader: reader(elite),
    }));
    const backward: string[] = [...times]
      .reverse()
      .map((t: number) => JSON.stringify(again.hold.read(posture, t)))
      .reverse();
    assert.deepStrictEqual(backward, forward, "reads do not depend on order");

    // 8. A foot strokes between goals; it does not pivot.
    const left = { type: "foot", side: "left" } as const;
    const kicked: IAutoMovieMotionHumanRepeatBetween = {
      type: "between",
      from: { effector: left, target: world(A) },
      to: { effector: left, target: world(B) },
    };
    const footed: IHumanStrokeStroked = requireMotionValue(humanStrokeArm(elite, {
      stroke: kicked,
      count: COUNT,
      start: AT,
      end: UNTIL,
      reader: reader(elite),
    }));
    assert.ok(requireMotionValue(humanStrokeSide(elite, kicked, undefined)) === "left" &&
        [0.9, 1.6].every((t: number): boolean =>
          vclose(
            footed.hold.read(posture, t).point,
            segment(readTiming(t).swing),
            1e-12,
          ),
        ) &&
        readMotionFinding(humanStrokeArm(elite, {
            stroke: { type: "pivot", goal: world(A), about: "wrist", angle: 30 },
            effector: left,
            count: COUNT,
            start: AT,
            end: UNTIL,
            reader: reader(elite),
          }))?.axis === "effector", "a foot strokes between two goals on its own side, and does not pivot");

    // 7. Refusals.
    assert.ok(
        readMotionFinding(humanStrokeClock(elite, { count: 2.5, start: AT, end: UNTIL })).axis === "count" &&
        readMotionFinding(humanStrokeClock(elite, { count: 0, start: AT, end: UNTIL })).axis === "count" &&
        readMotionFinding(humanStrokeClock(elite, { count: 2, start: AT, end: AT })).axis === "until" &&
        readMotionFinding(humanStrokeArm(elite, {
            stroke: { type: "slide", goal: world(A), along: { x: 1, y: 0, z: 0 }, travel: 0.1 },
            count: 2,
            start: AT,
            end: UNTIL,
            reader: reader(elite),
          })).axis === "effector", "a fractional or zero count, a still window and a pointless slide are refused");
  });
});

/**
 * A repeated trace stroke (`AutoMovieMotionHumanRepeat.of` with a `trace`
 * stroke): each cycle runs the closed path once, scaled about its first point
 * by the cycle's amplitude.
 *
 * Scenarios, over a reader that places the wrist on each goal's origin:
 *
 * 1. At every cycle's bounds the wrist is on the path's first point, and it
 *    rests there: the central difference of the wrist across each bound, at a
 *    millisecond step, is under 1 mm/s (the minimum-jerk timing starts and
 *    ends each piece at rest, so the rate there is O(step²)).
 * 2. Every cycle draws the same shape: at one share of two cycles, the
 *    wrist's offset from the first point divided by that cycle's amplitude is
 *    the same vector, and it stays in the frame's XZ plane.
 * 3. The path rides its frame: in a frame turned 90° about +Y, the offset is
 *    the world frame's turned by the same rotation.
 * 4. `start` is the frame's origin plus the first point; `length` at a slow
 *    pace is the closed square's 0.4 m perimeter over the pace for each
 *    cycle, and at a fast pace never less than the timing the stroke itself
 *    fits (a window that long is not refused).
 * 5. A window too short for the path's timing is refused on `until`.
 * 6. A stroke prepared again and read in reverse order reads the same.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the rest at the bounds, the shape, the frame, the length and the refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares trace strokes through the generator and the public Repeat members on a performer's context.
 * @evidence contracts/development/testing.md#independent-expectations The expected start is composed by hand, the perimeter is the square's, the turned offset is the rotation applied by hand, and rest is a finite difference.
 */
describe("repeated trace stroke", () => {
  /** The window: three cycles from 0.5 s to 6.5 s. */
  const AT: number = 0.5;

  const UNTIL: number = 6.5;

  const COUNT: number = 3;

  /** The frame's origin, world metres. */
  const ORIGIN: IAutoMovieVector3 = { x: 0.2, y: 1.1, z: 0.4 };

  /** A 10 cm square in the frame's XZ plane, left open: the stroke closes it. */
  const SQUARE: readonly IAutoMovieVector3[] = [
    { x: 0, y: 0, z: 0 },
    { x: 0.1, y: 0, z: 0 },
    { x: 0.1, y: 0, z: 0.1 },
    { x: 0, y: 0, z: 0.1 },
  ];

  test("runs the closed path once a cycle from rest, scaled by its amplitude in its frame", async () => {
    const body = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext<object> = {
      ...motionActionContext(body, {}),
      skill: humanSkillResolve({ type: "level", level: "novice" }, "unit"),
    };
    const posture: IAutoMovieMotionHumanPosture = context.entry.posture;
    const reader: IHumanStrokeArm["reader"] = (goal: IAutoMovieMotionHumanEffectorGoal): ReturnType<IHumanStrokeArm["reader"]> => ({
      success: true,
      value: (_posture: IAutoMovieMotionHumanPosture, seconds: number): IAutoMovieHumanLimbGoal => {
        const point: IAutoMovieVector3 = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(context, { target: goal.target })(seconds)).position;
        return { point, bend: { x: point.x, y: point.y - 0.3, z: point.z } };
      },
    });
    const frameAt = (rotation: IAutoMovieQuaternion): IAutoMovieMotionFrameTarget => ({
      type: "world",
      transform: { position: ORIGIN, rotation },
    });
    const strokeIn = (
      rotation: IAutoMovieQuaternion,
    ): IAutoMovieMotionHumanRepeatTrace => ({
      type: "trace",
      effector: { type: "hand", side: "right" },
      path: { type: "polyline", points: SQUARE },
      frame: frameAt(rotation),
    });
    const identity: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
    const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
      90,
    );
    const prepare = (rotation: IAutoMovieQuaternion, until: number = UNTIL) =>
      humanStrokeArm(context, {
        stroke: strokeIn(rotation),
        count: COUNT,
        start: AT,
        end: until,
        reader,
      });
    const straight: IHumanStrokeStroked = requireMotionValue(prepare(identity));
    const turned: IHumanStrokeStroked = requireMotionValue(prepare(turn));
    const clock: IHumanStrokeClock = requireMotionValue(humanStrokeClock(context, {
      count: COUNT,
      start: AT,
      end: UNTIL,
    }));
    const wrist = (stroked: typeof straight, t: number): IAutoMovieVector3 =>
      stroked.hold.read(posture, t).point;

    // 1. On the first point, at rest, at every bound.
    const h: number = 1e-3;
    assert.ok(clock.bounds.every(
        (b: number): boolean =>
          vclose(wrist(straight, b), ORIGIN, 1e-12) &&
          AutoMovieEngineVector3.length(
            AutoMovieEngineVector3.scale(
              AutoMovieEngineVector3.subtract(
                wrist(straight, b + h),
                wrist(straight, b - h),
              ),
              1 / (2 * h),
            ),
          ) < 1e-3,
      ), "the wrist rests on the first point at every cycle's bounds");

    // 2. One shape, scaled per cycle, in the frame's plane.
    const offset = (stroked: typeof straight, n: number, share: number) => {
      const t: number =
        clock.bounds[n]! + (clock.bounds[n + 1]! - clock.bounds[n]!) * share;
      return AutoMovieEngineVector3.subtract(wrist(stroked, t), ORIGIN);
    };
    assert.ok([0.2, 0.45, 0.8].every((share: number): boolean => {
        const a: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
          offset(straight, 0, share),
          1 / clock.amplitudes[0]!,
        );
        const b: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
          offset(straight, 2, share),
          1 / clock.amplitudes[2]!,
        );
        return (
          vclose(a, b, 1e-9) &&
          nclose(a.y, 0, 1e-12) &&
          AutoMovieEngineVector3.length(a) > 1e-3
        );
      }), "every cycle draws one shape scaled by its amplitude");

    // 3. The frame turns the path.
    assert.ok([0.3, 0.6].every((share: number): boolean =>
        vclose(
          offset(turned, 1, share),
          AutoMovieEngineQuaternion.rotateVector(turn, offset(straight, 1, share)),
          1e-9,
        ),
      ), "the path rides its frame");

    // 4. Start and length.
    const stroke: IAutoMovieMotionHumanRepeatTrace = strokeIn(identity);
    const slow: number = 0.01;
    const fast: number = requireMotionValue(AutoMovieMotionHumanRepeat.length(context, {
      stroke,
      count: COUNT,
      speed: 100,
    }));
    assert.ok(vclose(
        requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(context, { target: requireMotionValue(AutoMovieMotionHumanRepeat.start(context, { stroke })) })(0)).position,
        ORIGIN,
        1e-12,
      ) &&
        nclose(
          requireMotionValue(AutoMovieMotionHumanRepeat.length(context, {
            stroke,
            count: COUNT,
            speed: slow,
          })),
          (COUNT * 0.4) / slow,
          1e-9,
        ) &&
        fast > 0 &&
        prepare(identity, AT + fast).success, "a trace starts at its first point and is paced by its closed perimeter");

    // 6. Order independence.
    const times: number[] = [0.7, 1.9, 3.3, 4.1, 6.2];
    const forward: string[] = times.map((t: number) =>
      JSON.stringify(straight.hold.read(posture, t)),
    );
    const again: IHumanStrokeStroked = requireMotionValue(prepare(identity));
    const backward: string[] = [...times]
      .reverse()
      .map((t: number) => JSON.stringify(again.hold.read(posture, t)))
      .reverse();
    assert.deepStrictEqual(backward, forward, "reads do not depend on order");

    // 5. Too short a window.
    assert.ok(readMotionFinding(prepare(identity, AT + fast / 2))?.axis === "until", "a window shorter than the path's timing is refused");
  });
});
