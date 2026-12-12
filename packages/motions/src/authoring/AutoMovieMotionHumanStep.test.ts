import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeKerb } from "@automovie/archetypes";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineAir,
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionGround,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanClimbStairs,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanObstacle,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPlacedAction,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanStep,
  IAutoMovieMotionHumanSupportTransfer,
  IAutoMovieMotionHumanVerdicts,
  IAutoMovieMotionHumanWalkGait,
  IAutoMovieMotionHumanWalkParams,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCarrier,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanCut,
  AutoMovieMotionHumanDefaults,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanMeeting,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPose,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanReach,
  AutoMovieMotionHumanStep,
  AutoMovieMotionHumanVerdicts,
} from "../index";
import {
  prepareHumanFootLowest,
} from "../internal/foot-support/prepareHumanFootLowest";
import {
  prepareReadHumanFoot,
} from "../internal/foot-support/prepareReadHumanFoot";
import { ZERO } from "../internal/reference-frames/ZERO";
import { humanFixture } from "../internal/test/human/fixtures/humanFixture";
import {
  stepLocomoteGroundChecks,
} from "../internal/test/motions/authoring/stepLocomoteGroundChecks";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { createHumanMotionAbort } from "../internal/human-refusal-diagnostics/humanMotionAbort";

/**
 * Called steps close on the first heel strike after the station arrives.
 *
 * Scenarios:
 *
 * 1. A straight station finishing before the third closing strike keeps that
 *    strike and the half-second period.
 * 2. The same station finishing after that strike adds one step and keeps the
 *    same period.
 *
 * @evidence contracts/development/common.md#meaningful-documentation A called walk changes its closing strike by one period when the station crosses that strike's time.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares both walks through Step.gait on a stored body and reads their closing events.
 * @evidence contracts/development/testing.md#independent-expectations Standing initiation takes 0.25 s and the first swing takes 0.4 s. Three and four additional half-second periods give the two expected closing seconds.
 */
describe("actions walk called station end", () => {
  test("Called steps close on the first heel strike after the station arrives", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const speed: number = 0.8;
    const period: number = 0.5;
    const swing: number = 0.8;
    const to: IAutoMovieVector3 = { x: 0, y: 0, z: 1.68 };
    const gait: IAutoMovieMotionHumanWalkGait = {
      called: true,
      froude: speed ** 2 / (AutoMovieEngineGravity.STANDARD * body.measure.hipHeight),
      step: (): number => (speed * period) / body.measure.hipHeight,
      swing,
      lift: 0.05,
      arms: { shoulder: 0, elbow: 0, swing: 0 },
      lean: 0,
    };

    function lastFootfall(stationEnd: number): number | undefined {
      const context: IAutoMovieMotionHumanActionContext<
        Omit<IAutoMovieMotionHumanWalkParams, "pace">
      > = motionActionContext(body, {
        to,
        facing: { type: "yaw", yaw: 0 },
        station: {
          slot: 0,
          formation: {
            blocks: [
              {
                count: 1,
                layout: {
                  kind: "line",
                  files: 1,
                  ranks: 1,
                  spacing: { lateral: 1, depth: 1 },
                },
              },
            ],
            frame: {
              kind: "trajectory",
              samples: [
                { time: 0, x: 0, y: 0, z: 0 },
                { time: stationEnd, ...to },
              ],
            },
          },
        },
      });
      const walk = AutoMovieMotionHumanStep.gait(context, { gait });
      assert.ok(walk.success);
      return walk.value.events.find((event) => event.name === "lastFootfall")?.time;
    }

    const third: number = 0.25 + swing * period + 3 * period;
    const early: number | undefined = lastFootfall(third - 0.05);
    const late: number | undefined = lastFootfall(third + 0.05);
    assert.ok(early !== undefined && nclose(early, third, 1e-9), "completion before the third strike closes there");
    assert.ok(late !== undefined && nclose(late, third + period, 1e-9), "completion after the third strike closes one period later");
  });
});

/**
 * A called gait keeps its plant through the opening of a turn and then
 * follows a moving station in film time while its strikes follow the cue.
 *
 * Scenarios:
 *
 * 1. The station starts behind the walker and moves straight at 0.8 m/s. Its
 *    beats are slower than the gait's nominal half-second steps. The events
 *    are ordered, and the foot is planted at the start of the turn.
 * 2. Two reads a quarter second apart during travel show 0.2 m of progression.
 *    The root-only and complete readers agree in forward and shuffled reads.
 * 3. An opening just wider than the walker's chest admits the plan, and making
 *    it just narrower reports the actual reach refusal and feasible breadth.
 *
 * @evidence contracts/development/common.md#meaningful-documentation A called gait uses the same film clock for cue placement, a planted opening and travelling along its station.
 * @evidence contracts/development/testing.md#behavioral-verification Plans one gait with a stored body, a linear station and a beat cue. Resolves its displayed plant by forward kinematics, checks both posture readers and queries a slightly narrower doorway through the same gait entry.
 * @evidence contracts/development/testing.md#independent-expectations The station's declared speed fixes the travel difference. The ground fixes the lowest displayed sole socket's height, and the opening plant fixes the allowed drift of its tracked point. The measured chest breadth fixes the doorway boundary.
 */
describe("actions walk opening turn", () => {
  test("A called gait keeps its plant through the opening of a turn and then follows a moving station in film time while its strikes follow the cue", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const offset: number = 4;
    const speed: number = 0.8;
    const distance: number = 3;
    const to: IAutoMovieVector3 = { x: 0, y: 0, z: -distance };
    const context: IAutoMovieMotionHumanActionContext<
      Omit<IAutoMovieMotionHumanWalkParams, "pace">
    > = {
      ...motionActionContext<Omit<IAutoMovieMotionHumanWalkParams, "pace">>(
        body,
        {
          to,
          station: {
            slot: 0,
            formation: {
              blocks: [
                {
                  count: 1,
                  layout: {
                    kind: "line",
                    files: 1,
                    ranks: 1,
                    spacing: { lateral: 1, depth: 1 },
                  },
                },
              ],
              frame: {
                kind: "trajectory",
                samples: [
                  { time: offset, x: 0, y: 0, z: 0 },
                  { time: offset + distance / speed, ...to },
                ],
              },
            },
          },
          cadence: { cue: "pulse" },
        },
        { offset },
      ),
      attributes: { discipline: 1 },
      cue: () => ({
        success: true,
        value: Array.from({ length: 20 }, (_, k) => ({
          name: "beat",
          time: offset + 0.73 + k * 0.55,
        })),
      }),
    };
    const gait: IAutoMovieMotionHumanWalkGait = {
      called: true,
      froude: speed ** 2 / (AutoMovieEngineGravity.STANDARD * body.measure.hipHeight),
      step: (): number => (speed * 0.5) / body.measure.hipHeight,
      swing: 0.8,
      lift: 0.05,
      arms: { shoulder: 0, elbow: 0, swing: 0 },
      lean: 0,
    };
    const breadth: number = body.measure.chestBreadth;
    function obstacle(width: number): IAutoMovieMotionHumanObstacle {
      return {
        subject: "doorway",
        footprint: [
          { x: -1, y: 0, z: -0.64 },
          { x: 1, y: 0, z: -0.64 },
          { x: 1, y: 0, z: -0.72 },
          { x: -1, y: 0, z: -0.72 },
        ],
        bottom: 0,
        top: body.measure.stature + 0.1,
        apertures: [
          {
            id: "opening",
            at: { x: 0, y: 0, z: -0.68 },
            across: { x: 1, y: 0, z: 0 },
            width,
            height: body.measure.stature + 0.05,
          },
        ],
      };
    }
    const prepared = AutoMovieMotionHumanStep.gait(
      { ...context, obstacles: () => [obstacle(breadth + 0.001)] },
      { gait },
    );
    assert.ok(prepared.success);
    const part = prepared.value;
    const track = part.tracks.find((track) => track.type === "posture")!;
    const readRoot = track.prepareRead!(["root"]);
    const strikes: number[] = part.events
      .filter((event: IAutoMovieMotionEvent): boolean =>
        /HeelStrike\d+$/.test(event.name),
      )
      .map((event: IAutoMovieMotionEvent): number => event.time);
    assert.ok(strikes.length >= 5 &&
        strikes.every((t, i) => i === 0 || t > strikes[i - 1]!) &&
        strikes.some((t, i) => i > 0 && t - strikes[i - 1]! > 0.51), "the heel strikes are ordered and reflect the slower cues");

    const display: ReturnType<typeof motionActionContext.prepareDisplay> =
      motionActionContext.prepareDisplay(body);
    const sole = (["heelLeft", "ballLeft", "toeLeft"] as const).map((socket) => {
      const frame = body.surfaces.sockets[socket];
      return {
        index: AutoMovieEngineBoneIndex[frame.bone],
        point:
          AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
            frame,
          ),
      };
    });
    function plant(t: number): { pivot: IAutoMovieVector3; height: number } {
      const posture = track.read(t);
      const goal = posture.limbs.leftLeg;
      assert.ok(goal?.planted === true && goal.contact !== undefined, `the gait declares the left opening plant at ${t} s`);
      const { bones } = display(posture);
      const foot: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex.leftFoot]!;
      const pivot: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        foot.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(
          foot.worldRotation,
          goal!.contact!,
        ),
      );
      // A flat stance tracks the toe joint as its pivot. The sole sockets lie
      // below it, and the toe socket moves with its own bone.
      const height: number = Math.min(
        ...sole.map(({ index, point }): number => point(bones[index]!).y),
      );
      return { pivot, height };
    }
    const planted = plant(0.075);
    const opening = plant(0.15);
    const slip: number = AutoMovieEngineVector3.distance(
      planted.pivot,
      opening.pivot,
    );
    assert.ok(planted.height >= -AutoMovieEngineFilmTolerance.RIGID &&
        opening.height >= -AutoMovieEngineFilmTolerance.RIGID &&
        planted.height <= AutoMovieEngineFilmTolerance.SITE &&
        opening.height <= AutoMovieEngineFilmTolerance.SITE &&
        slip <= AutoMovieEngineFilmTolerance.SLIP, `the opening plant stays on the floor (sole height ${planted.height} m and ${opening.height} m, pivot slip ${slip} m)`);
    const earlier: number = part.end - 1.4;
    const later: number = earlier + 0.25;
    const a: IAutoMovieVector3 = track.read(earlier).root;
    const b: IAutoMovieVector3 = track.read(later).root;
    assert.ok(nclose(a.z - b.z, speed * 0.25, AutoMovieEngineFilmTolerance.REFINEMENT) &&
        vclose(readRoot(later).root, b, 1e-12) &&
        vclose(readRoot(earlier).root, a, 1e-12) &&
        vclose(track.read(later).root, b, 1e-12) &&
        vclose(track.read(-1).root, track.read(0).root, 1e-12) &&
        vclose(track.read(part.end + 1).root, track.read(part.end).root, 1e-12), "steady travel follows film time and survives shuffled reads");
    const blocked = AutoMovieMotionHumanStep.gait(
      { ...context, obstacles: () => [obstacle(breadth - 0.001)] },
      { gait },
    );
    assert.equal(blocked.success, false);
    assert.equal(blocked.value, null);
    const refusal = blocked.errors[0];
    assert.ok(refusal?.kind === "reach" && refusal.axis === "path" &&
      refusal.feasible?.kind === "range" && refusal.feasible.minimum === breadth,
      "the nearest narrower opening reports a reach refusal");
  });
});

/**
 * `AutoMovieMotionHumanStep` moves the support in whole steps: `toward` walks
 * to a frame inside an act, `capture` catches a push, `stance` chooses the base
 * pose that brings goals within reach. (`shuffle`, `climbing` and `climb`
 * have their own cases.)
 *
 * On a trained m-average performer standing at the origin facing +Z:
 *
 * Scenarios:
 *
 * 1. `toward` a frame 1.5 m ahead after a 0.4 s wait, yields the same
 *    root and ankles as `locomote` over the same native walk. The arms hold
 *    during the wait and swing while walking. All heel strikes occur at
 *    their measured seconds after the wait.
 * 2. `toward` refuses a window 1 µs shorter than the steps with `parameter`
 *    (axis `end`), feasible from the opening plus the measured duration.
 * 3. `capture` of a 5 N·s push is absorbed: the part has no primitive and no
 *    event. A 1500 N·s push reports the asymptotic capture limit (`base`, axis
 *    `impulse`). A push 1 µN·s above that limit has the same refusal. A push
 *    1 µN·s below needs a longer window (`parameter`, axis `time`) and lands
 *    its last step at the end of that window. At 0.7 times the limit,
 *    `capture<k>` falls exactly `k` step periods after the push. The opening
 *    plants hold until lift. The root follows the ankles' midpoint in the
 *    horizontal plane and lowers when the original height puts an ankle
 *    beyond reach. An entry with deeper knee bend keeps its height on another
 *    capture. The part reports the four defaults it reads.
 * 4. `stance`: a hand goal within reach chooses `stay` at the entry root; a
 *    goal 1.1 m ahead chooses `step`, its root moved toward the goal by
 *    exactly the step `Reach.measure` says it needs; the candidates' order
 *    decides (`step` first wins even when `stay` would hold); a goal no
 *    candidate covers is refused with `reach` (axis `goals`).
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each member's decision, its timing, its geometry and its refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Composes each Step part over the entered base through the public act and reads postures, events, defaults and refusals.
 * @evidence contracts/development/testing.md#independent-expectations The authored wait fixes the first instant and the target fixes the route. The measurement and locomotion commands independently expose the same schedule and placed gait. Capture timing follows the documented step period.
 */
describe("step", () => {
  /** Compare the four swinging joints to the posture beneath the walk. */
  function unchangedArms(
    shown: IAutoMovieMotionHumanPosture,
    beneath: IAutoMovieMotionHumanPosture,
  ): boolean {
    return (["leftUpperArm", "rightUpperArm", "leftLowerArm", "rightLowerArm"] as const)
      .every((bone): boolean => JSON.stringify(shown.joints[bone]) === JSON.stringify(beneath.joints[bone]));
  }

  /**
   * Compose an act of parts over the entered base.
   *
   * @param context The occurrence's context.
   * @param phases The act's phases.
   * @param parts The parts.
   * @returns The act's plan.
   */
  type ReadPosture = (time: number) => IAutoMovieMotionHumanPosture;

  function act(
    context: IAutoMovieMotionHumanActionContext,
    phases: Parameters<typeof AutoMovieMotionHumanBase.entered>[1]["phases"],
    parts: IAutoMovieMotionHumanPreparedPart[],
    base = AutoMovieMotionHumanBase.entered(context, { phases }),
  ): ReadPosture {
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts,
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(context.body, motion);
    return (time) => read(time, [], undefined, context.entry.posture);
  }

  /**
   * A world frame at a point, unrotated.
   *
   * @param position The point, metres.
   * @returns The frame target.
   */
  function world(position: IAutoMovieVector3): IAutoMovieMotionFrameTarget {
    return {
      type: "world",
      transform: { position, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    };
  }

  test("`AutoMovieMotionHumanStep` moves the support in whole steps: `toward` walks to a frame inside an act, `capture` catches a push, `stance` chooses the base pose that brings goals within reach", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const entry = context.entry;

    // 1: toward and locomote place the same native walk.
    const arrival: IAutoMovieVector3 = { x: 0, y: 0, z: 1.5 };
    const target: IAutoMovieMotionFrameTarget = world(arrival);
    const route: IAutoMovieMotionHumanStep.IMeasureLocomote = {
      mode: "walk",
      path: [arrival],
      face: 0,
    };
    const routed: IAutoMovieMotionHumanStep.ILocomoteMeasure =
      AutoMovieMotionHumanStep.measureLocomote(context, route);
    if (!routed.success) throw new Error(routed.errors[0]!.reason);
    assert.ok(routed.value !== null);
    const window = (length: number) =>
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "wait", length: 0.4, still: true, event: false },
          { name: "go", length, fixed: true },
          { name: "rest", length: 0.5, still: true },
        ],
      }));
    const phases = window(routed.value.duration);
    const from: number = phases.time("go");
    const towardProps: IAutoMovieMotionHumanStep.IToward<"wait" | "go" | "rest" | "start" | "end"> = {
      phases,
      target,
      start: "go",
      end: "rest",
    };
    const towardPart: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanStep.toward(context, towardProps));
    const stepped: ReadPosture = act(context, phases, [towardPart]);
    const base: ReadPosture = act(context, phases, []);
    const travelled: ReadPosture = act(
      context,
      phases,
      [],
      requireMotionValue(AutoMovieMotionHumanStep.locomote(context, {
        ...route,
        phases,
        start: "go",
        end: "rest",
      })),
    );
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const demand = body.poseResolution.prepareBones(["leftFoot", "rightFoot"]);
    function feet(posture: IAutoMovieMotionHumanPosture) {
      const bones = demand.map(display(posture));
      return {
        left: bones[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition,
        right: bones[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition,
      };
    }
    const samples: number[] = [];
    for (let t: number = 0; t <= phases.end + 1e-12; t += 1 / 30) samples.push(t);
    assert.ok(unchangedArms(stepped(from / 2), base(from / 2)) &&
        samples.some((t: number): boolean => t > from && t < from + routed.value.duration &&
          !unchangedArms(stepped(t), base(t))), "toward holds the entry arms during the wait and swings them while stepping");
    const strikes = towardPart.events.filter(({ name }) =>
      /HeelStrike\d+$/.test(name),
    );
    assert.ok(strikes.length === routed.value.footfalls.length &&
        strikes.every(({ name, time }, i): boolean =>
          name.startsWith(routed.value.footfalls[i]!.side) &&
          nclose(time - from, routed.value.footfalls[i]!.time, 1e-9)), "toward places every measured heel strike after its opening");

    // 2: toward's window.
    const short = window(routed.value.duration - 1e-6);
    const declined: ReturnType<typeof AutoMovieMotionHumanStep.toward> = AutoMovieMotionHumanStep.toward(context, {
      ...towardProps,
      phases: short,
    });
    assert.equal(declined.success, false);
    assert.equal(declined.value, null);
    const tooShort: IAutoMovieMotionError | undefined = declined.errors[0];
    assert.ok(tooShort?.kind === "parameter" &&
        tooShort.axis === "end" &&
        tooShort.feasible?.kind === "range" &&
        nclose(tooShort.feasible.minimum ?? NaN, short.time("go") + routed.value.duration, 1e-9), "toward refuses a window shorter than its steps on end");

    // 3: capture.
    const pushWindow = (length: number) =>
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "push", length: 0.2, still: true, event: false },
          { name: "recover", length, still: true },
        ],
      }));
    const pushPhases = pushWindow(2.8);
    const push = (
      impulse: IAutoMovieVector3,
      phases: typeof pushPhases = pushPhases,
      actor: IAutoMovieMotionHumanActionContext = context,
    ) =>
      AutoMovieMotionHumanStep.capture(actor, {
        phases,
        impulse,
        time: "recover",
      });
    const absorbed = requireMotionValue(push({
      x: 0,
      y: 0,
      z: 5,
    }));
    assert.ok(absorbed.tracks.length === 0 && absorbed.events.length === 0, "a small push is absorbed without a step");
    const refused = push({ x: 0, y: 0, z: 1500 });
    assert.ok(!refused.success && refused.value === null);
    const hopeless = refused.errors[0];
    assert.ok(hopeless?.kind === "base" &&
        hopeless.axis === "impulse" &&
        hopeless.feasible?.kind === "range" &&
        (hopeless.feasible.maximum ?? 0) > 5, "a push beyond capture is refused on impulse with the asymptotic limit");
    const limit: number =
      hopeless?.feasible?.kind === "range" ? (hopeless.feasible.maximum ?? 0) : 0;
    const overLimit = push({ x: 0, y: 0, z: limit + 1e-6 });
    assert.ok(!overLimit.success && overLimit.value === null);
    const beyond = overLimit.errors[0];
    assert.ok(beyond?.kind === "base" && beyond.axis === "impulse", "a push 1 µN·s above the asymptotic limit is refused on impulse");
    const within: IAutoMovieVector3 = { x: 0, y: 0, z: limit - 1e-6 };
    const interrupted = push(within);
    assert.ok(!interrupted.success && interrupted.value !== null);
    assert.ok(interrupted.value.events.length > 0);
    assert.ok(interrupted.value.events.every((event) => event.time <= pushPhases.end));
    const timeRefusal = interrupted.errors[0];
    if (
      timeRefusal?.kind !== "parameter" ||
      timeRefusal.axis !== "time" ||
      timeRefusal.feasible?.kind !== "range" ||
      timeRefusal.feasible.maximum === null
    )
      throw new Error("a push 1 µN·s below the asymptotic limit needs more time");
    const latestPush: number = timeRefusal.feasible.maximum;
    const recovery = pushWindow(pushPhases.end - latestPush);
    const finalLanding = requireMotionValue(push(within, recovery)).events.at(-1);
    assert.ok(latestPush < pushPhases.time("recover") &&
        finalLanding !== undefined &&
        /^capture\d+$/.test(finalLanding.name) &&
        nclose(finalLanding.time, recovery.end, 1e-9), "the same push lands its last capture step at the end of the extended window");
    const shoved = requireMotionValue(push({
      x: 0,
      y: 0,
      z: 0.7 * limit,
    }));
    const period: number = AutoMovieMotionHumanDefaults.number(context, {
      key: "step.period",
    }).value;
    const at: number = pushPhases.time("recover");
    const caught: ReadPosture = act(context, pushPhases, [shoved]);
    const end: number = pushPhases.end;
    const landings = shoved.events.filter((e) => /^capture\d+$/.test(e.name));
    assert.ok(landings.length >= 1 &&
        landings.every(
          (e, k) =>
            e.name === `capture${k + 1}` &&
            nclose(e.time, at + (k + 1) * period, 1e-9),
        ), "a hard push steps, each landing one period after the last");
    const openingPlants = shoved.contacts.filter((window) => window.start === 0);
    assert.ok(openingPlants.length === 2 &&
        openingPlants.every((window) => {
          const side = window.part === "leftFoot" ? "left" : "right";
          const sample: number = end * window.end * (1 - Number.EPSILON);
          return vclose(feet(caught(sample))[side], entry.feet[side].ankle, 1e-9);
        }), "both opening ankles hold their place through their first plant");
    const opening = feet(caught(0));
    const final: IAutoMovieMotionHumanPosture = caught(
      end * (1 - Number.EPSILON),
    );
    const landed = feet(final);
    const moved: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      AutoMovieEngineVector3.prepareLerp(landed.left, landed.right)(0.5),
      AutoMovieEngineVector3.prepareLerp(opening.left, opening.right)(0.5),
    );
    const rootMoved: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      final.root,
      caught(0).root,
    );
    assert.ok(nclose(rootMoved.x, moved.x, 1e-9) && nclose(rootMoved.z, moved.z, 1e-9) && moved.z > 0, "the root follows the ankles' midpoint along the push");
    const hips = body.poseResolution
      .prepareBones(["leftUpperLeg", "rightUpperLeg"])
      .map(display(final));
    const reach: number = body.measure.thigh + body.measure.shank;
    const restoredSpans: readonly number[] = (["left", "right"] as const).map(
      (side): number => {
        const hip = hips[AutoMovieEngineBoneIndex[`${side}UpperLeg`]]!.worldPosition;
        const ankle = landed[side];
        return Math.hypot(
          hip.x - ankle.x,
          hip.y - rootMoved.y - ankle.y,
          hip.z - ankle.z,
        );
      },
    );
    assert.ok(rootMoved.y < 0 && restoredSpans.some((span) => span > reach), "the root lowers to reach an ankle beyond the original hip height's reach");

    const roomy: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: {
          ...entry.posture,
          root: { ...entry.posture.root, y: entry.posture.root.y - 0.2 },
          limbs: {
            ...entry.posture.limbs,
            leftLeg: {
              point: entry.feet.left.ankle,
              bend: {
                ...entry.feet.left.ankle,
                z: entry.feet.left.ankle.z + body.measure.shank,
              },
              rotation: entry.feet.left.rotation,
              planted: true,
            },
            rightLeg: {
              point: entry.feet.right.ankle,
              bend: {
                ...entry.feet.right.ankle,
                z: entry.feet.right.ankle.z + body.measure.shank,
              },
              rotation: entry.feet.right.rotation,
              planted: true,
            },
          },
        },
      },
    );
    const roomyResult = push({ x: 0, y: 0, z: 1500 }, pushPhases, roomy);
    assert.ok(!roomyResult.success && roomyResult.value === null);
    const roomyRefusal = roomyResult.errors[0];
    const roomyLimit: number =
      roomyRefusal?.feasible?.kind === "range"
        ? (roomyRefusal.feasible.maximum ?? 0)
        : 0;
    const roomyStep = requireMotionValue(push(
      { x: 0, y: 0, z: 0.7 * roomyLimit },
      pushPhases,
      roomy,
    ));
    const roomyRead: ReadPosture = act(roomy, pushPhases, [roomyStep]);
    assert.ok(roomyStep.events.length > 0 &&
        samples
          .filter((t) => t < end)
          .every((t) => nclose(roomyRead(t).root.y, roomy.entry.posture.root.y, 1e-9)) &&
        nclose(
          roomyRead(end * (1 - Number.EPSILON)).root.y,
          roomy.entry.posture.root.y,
          1e-9,
        ), "a capture with enough knee bend keeps its opening height");
    assert.deepEqual(shoved.defaults.map((use) => use.key), ["step.length", "step.clearance", "step.period", "balance.margin"], "capture reports the defaults it read");

    // 4: stance.
    const shoulder: IAutoMovieVector3 = { x: -0.18, y: 1.35, z: 0.35 };
    const near: IAutoMovieMotionFrameTarget = world(shoulder);
    const farPoint: IAutoMovieVector3 = { x: -0.18, y: 1.2, z: 1.1 };
    const far: IAutoMovieMotionFrameTarget = world(farPoint);
    const hand = { type: "hand", side: "right" } as const;
    const stay: IAutoMovieMotionHumanStep.IStance = requireMotionValue(AutoMovieMotionHumanStep.stance(
      context,
      {
        goals: [{ effector: hand, target: near }],
        candidates: ["stay", "step"],
      },
    ));
    assert.ok(stay.candidate === "stay" && vclose(stay.root.position, entry.posture.root, 0), "a goal within reach stays at the entry root");
    const need: number = requireMotionValue(AutoMovieMotionHumanReach.prepareMeasure(context, {
      limb: "rightArm",
      side: "right",
      target: far,
      effector: hand,
    })(0)).step;
    const toward: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
      x: farPoint.x - entry.posture.root.x,
      y: 0,
      z: farPoint.z - entry.posture.root.z,
    });
    const step: IAutoMovieMotionHumanStep.IStance = requireMotionValue(AutoMovieMotionHumanStep.stance(
      context,
      {
        goals: [{ effector: hand, target: far }],
        candidates: ["stay", "step"],
      },
    ));
    assert.ok(need > 0 &&
        step.candidate === "step" &&
        vclose(
          step.root.position,
          AutoMovieEngineVector3.addScaled(entry.posture.root, toward, need),
          1e-9,
        ), "a goal out of reach steps toward it by the step it needs");
    assert.ok(requireMotionValue(AutoMovieMotionHumanStep.stance(context, {
        goals: [{ effector: hand, target: near }],
        candidates: ["step", "stay"],
      })).candidate === "step", "the candidates' order decides");
    const uncovered: ReturnType<typeof AutoMovieMotionHumanStep.stance> = AutoMovieMotionHumanStep.stance(context, {
          goals: [{ effector: hand, target: far }],
          candidates: ["stay"],
        });
    assert.equal(uncovered.success, false, "a goal no candidate covers is refused on goals");
    assert.equal(uncovered.value, null);
    assert.deepEqual(uncovered.errors.map(({ kind, axis }) => [kind, axis]), [["reach", "goals"]]);

    // 1, continued: both commands use the same placed native gait.
    assert.ok(samples.filter((t) => t <= from + routed.value.duration).every((t) => {
        const a = stepped(t);
        const b = travelled(t);
        return (
          vclose(a.root, b.root, 1e-9) &&
          vclose(feet(a).left, feet(b).left, 1e-9) &&
          vclose(feet(a).right, feet(b).right, 1e-9)
        );
      }), "toward steps as locomote does");
  });
});

/**
 * Boarding joins a world plant to a moving deck material point.
 *
 * Scenarios:
 *
 * 1. At the lead contact the foot's forward velocity matches a deck gliding at
 *    0.12 m/s. Both ankles then travel with the deck after their own landings.
 * 2. Swapping two cues refuses their order. Moving both seats three metres
 *    beyond the entry refuses the required step distance.
 * 3. Entering after action time zero preserves both ankle positions at the
 *    supplied entry second on a moving departure deck.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios give the contact clock, carrier speed and refusal inputs.
 * @evidence contracts/development/testing.md#behavioral-verification Evaluate the board part against live deck frames and resolve the committed ankles from the resulting pose.
 * @evidence contracts/development/testing.md#independent-expectations The deck's constant translation gives the expected touchdown velocity and subsequent displacement directly.
 */
describe("step board", () => {
  /** Read the two ankles from the joints written by the evaluator. */
  function prepareAnkles(
    context: IAutoMovieMotionHumanActionContext,
    motion: IAutoMovieMotionHumanPrepared,
  ): (t: number) => IAutoMovieResolvedBones {
    const { body, entry }: IAutoMovieMotionHumanActionContext = context;
    const sample = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const inputs = motion.inputs.map(({ target }) =>
      AutoMovieMotionHumanFrame.prepareSample(context, { target }),
    );
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body, entry.pose);
    const feet = body.poseResolution.prepareBones(["leftFoot", "rightFoot"]);
    return (t: number): IAutoMovieResolvedBones => feet.map(
      display(
        sample(
          t,
          inputs.map((input: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample =>
            requireMotionValue(input(t))),
          undefined,
          entry.posture,
        ),
      ),
    );
  }

  const SPEED: number = 0.12;

  /** The deck translates without turning. */
  function deckAt(t: number): IAutoMovieRigidTransform {
    return {
      position: { x: 0, y: 0, z: SPEED * t },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
  }

  test("Boarding joins a world plant to a moving deck material point", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const deck: IAutoMovieMotionHumanProp = {
      subject: "deck",
      points: {
        left: {
          point: {
            ...standing.entry.feet.left.ankle,
            y: 0,
            z: standing.entry.feet.left.ankle.z + 0.1,
          },
          normal: { x: 0, y: 1, z: 0 },
        },
        right: {
          point: {
            ...standing.entry.feet.right.ankle,
            y: 0,
            z: standing.entry.feet.right.ankle.z + 0.1,
          },
          normal: { x: 0, y: 1, z: 0 },
        },
      },
      frame: deckAt(0),
      motion: deckAt,
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [deck] },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "lift" | "lead" | "boarded"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "wait", length: 0.15, fixed: true },
        { name: "lift", length: 0.35, fixed: true },
        { name: "lead", length: 0.5, fixed: true },
        { name: "boarded", length: 0.7, fixed: true },
      ],
    }));
    const onto: IAutoMovieMotionHumanStep.IBoard["onto"] = {
      left: { type: "site", entity: "deck", site: "left" },
      right: { type: "site", entity: "deck", site: "right" },
    };
    const request: IAutoMovieMotionHumanStep.IBoard<"start" | "end" | "wait" | "lift" | "lead" | "boarded"> = {
      phases,
      onto,
      lead: "left",
      start: "lift",
      time: "lead",
      end: "boarded",
    };
    const base: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanStep.board(context, request));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
    }));
    const read = prepareAnkles(context, motion);
    const left: number = AutoMovieEngineBoneIndex.leftFoot;
    const lead: number = phases.time("lead");
    const landed = read(lead)[left]!.worldPosition;
    const h: number = 1e-4;
    assert.deepEqual(nclose((landed.z - read(lead - h)[left]!.worldPosition.z) / h, SPEED, 1e-3), true, "sole touchdown inherits deck velocity");
    const from = read(1.05);
    const to = read(1.45);
    for (const foot of ["leftFoot", "rightFoot"] as const) {
      const index: number = AutoMovieEngineBoneIndex[foot];
      assert.deepEqual(nclose(
          to[index]!.worldPosition.z - from[index]!.worldPosition.z,
          0.4 * SPEED,
          1e-6,
        ), true, `${foot} stays fixed to the carrier`);
    }
    assert.deepEqual(motion.contacts
        .filter(({ support }) => support.kind === "prop" && support.subject === "deck")
        .map(({ part }) => part)
        .sort((a, b): number => (a < b ? -1 : a > b ? 1 : 0)), ["leftFoot", "rightFoot"], "both terminal plants name their supporting site");

    const backward: ReturnType<typeof AutoMovieMotionHumanStep.board> = AutoMovieMotionHumanStep.board(context, { ...request, time: "wait" });
    assert.equal(backward.success, false, "unordered cues identify the lead time");
    assert.equal(backward.value, null);
    assert.equal(backward.errors[0]?.axis, "time");
    const distant: ReturnType<typeof AutoMovieMotionHumanStep.board> = AutoMovieMotionHumanStep.board(context, {
        ...request,
        onto: {
          left: { type: "world", transform: deckAt(25) },
          right: { type: "world", transform: deckAt(25) },
        },
      });
    assert.equal(distant.success, false, "a long transfer identifies the landing");
    assert.equal(distant.value, null);
    assert.equal(distant.errors[0]?.axis, "onto");

    const entered: IAutoMovieMotionHumanActionContext = {
      ...context,
      entry: {
        ...context.entry,
        time: 0.1,
        supports: [
          {
            part: "leftFoot",
            kind: "plant",
            support: { kind: "prop", subject: "deck" },
          },
          {
            part: "rightFoot",
            kind: "plant",
            support: { kind: "prop", subject: "deck" },
          },
        ],
      },
    };
    const departure: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(entered, {
      phases,
      base: requireMotionValue(AutoMovieMotionHumanStep.board(entered, request)),
      parts: [],
    }));
    const atEntry: IAutoMovieResolvedBones =
      prepareAnkles(entered, departure)(entered.entry.time);
    for (const side of ["left", "right"] as const)
      assert.ok(nclose(
          atEntry[AutoMovieEngineBoneIndex[`${side}Foot`]]!.worldPosition.z,
          entered.entry.feet[side].ankle.z,
          AutoMovieEngineFilmTolerance.REFINEMENT,
        ), `${side} ankle keeps its entered position on the moving source`);
  });
});

/**
 * `AutoMovieMotionHumanStep.climbing` times a flight of stairs in closed form,
 * and `AutoMovieMotionHumanStep.climb` steps it: every step's toe-off and
 * tread contact at their even shares of the climb, each foot free of its plant
 * while it swings, and both feet on the last tread at the end.
 *
 * Scenarios:
 *
 * 1. Over every stored body, four treads take five steps step over step and
 *    eight step by step, each `60 / 90 x sqrt(hip / 0.929)` seconds (90 steps a
 *    minute, Mian et al. 2007, scaled by dynamic similarity), and the settle is
 *    the `stairs.settle` default's 0.3 of a step.
 * 2. An act of the climb and its settle on the entry stance: the events
 *    `toeOff<n>` and `treadContact<n>` follow one another in order, each step
 *    within a quarter of its even fifth of the climb (a trained performer's
 *    step-to-step scatter), the last landing at `arrived`.
 * 3. Each foot's plant windows leave out the middle of every swing it makes,
 *    the entry stance's whole-act plants giving way to the climb's.
 * 4. At the end both ankles stand four 0.17 m risers above where they began,
 *    within 1 mm.
 * 5. Another seed times the steps otherwise, and planning it again replays the
 *    same step times.
 * 6. A 0.4 hip-height riser is refused on `riser` under either seed.
 *    A shallow tread adds its own finding. A missing rail leaves no climb.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the flight, the closed-form timing and the bounds with their sources.
 * @evidence contracts/development/testing.md#behavioral-verification Plans the climb through the public Step and Authoring owners and reads the composed plan's events, contacts and postures.
 * @evidence contracts/development/testing.md#independent-expectations Step counts follow from the patterns, seconds from the cited cadence and the hip height, and the landed height from the authored risers.
 */
describe("step climb", () => {
  /** Rounding of a few products of seconds, seconds. */
  const ROUNDING: number = 1e-9;

  /** How far a landed ankle may sit from its tread's height, metres. */
  const LANDING: number = 0.001;

  /**
   * The hip height the stair cadence is stated at, metres: Winter's
   * greater-trochanter height, 0.530 of stature, of the 175.3 cm mean adult US
   * male (Fryar et al. 2021), about 0.93 m.
   */
  const REFERENCE_HIP: number = 0.53 * 1.753;

  /*
   * A climb and its settle composed on the entry stance.
   */
  function climbed(
    body: IAutoMovieMotionHumanBody,
    params: IAutoMovieMotionHumanClimbStairs.IParams,
    seed: string = "unit",
  ) {
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      params,
      { seed },
    );
    const timed: IAutoMovieMotionHumanStep.IClimbed =
      requireMotionValue(AutoMovieMotionHumanStep.climbing(context, params));
    const phases: IAutoMovieMotionHumanPhases<
      "start" | "climb" | "arrived" | "end"
    > = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "climb", length: timed.duration, event: false },
        { name: "arrived", length: timed.settle },
      ],
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [
        requireMotionValue(AutoMovieMotionHumanStep.climb(context, {
          ...params,
          phases,
          end: "arrived",
        })),
      ],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    return {
      events: motion.events,
      end: motion.end,
      contacts: motion.contacts,
      posture: (time: number) => read(time, [], undefined, context.entry.posture),
    };
  }

  /*
   * The share of the act an event names.
   */
  function eventTime(events: readonly IAutoMovieMotionEvent[], name: string): number {
    const event: IAutoMovieMotionEvent | undefined = events.find(
      (e: IAutoMovieMotionEvent): boolean => e.name === name,
    );
    if (event === undefined) throw new Error(`no event ${name}`);
    return event.time;
  }

  test("`AutoMovieMotionHumanStep.climbing` times a flight of stairs in closed form, and `AutoMovieMotionHumanStep.climb` steps it: every step's toe-off and tread contact at their even shares of the climb, each foot free of its plant while it swings, and both feet on the last tread at the end", async () => {
    // 1. The closed-form timing over every body.
    for (const name of humanFixture.NAMES) {
      const body: IAutoMovieMotionHumanBody = await humanFixtureBody(name);
      const context: IAutoMovieMotionHumanActionContext = motionActionContext(
        body,
        {},
      );
      const period: number =
        (60 / 90) * Math.sqrt(body.measure.hipHeight / REFERENCE_HIP);
      const over: IAutoMovieMotionHumanStep.IClimbed =
        requireMotionValue(AutoMovieMotionHumanStep.climbing(context, { count: 4 }));
      const by: IAutoMovieMotionHumanStep.IClimbed =
        requireMotionValue(AutoMovieMotionHumanStep.climbing(context, {
          count: 4,
          pattern: "stepByStep",
        }));
      assert.ok(over.steps === 5 &&
          by.steps === 8 &&
          nclose(over.duration, 5 * period, ROUNDING) &&
          nclose(by.duration, 8 * period, ROUNDING) &&
          nclose(over.settle, 0.3 * period, ROUNDING), `${name}: the steps and their seconds`);
    }

    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: IAutoMovieMotionHumanClimbStairs.IParams = {
      count: 4,
      riser: 0.17,
      tread: 0.28,
    };
    const plan = climbed(body, params);

    // 2. The steps' events in order, each step near its even share of the
    // climb, the last landing at the arrival.
    const climb: number = eventTime(plan.events, "arrived");
    let landed: number = 0;
    for (let n: number = 1; n <= 5; ++n) {
      const off: number = eventTime(plan.events, `toeOff${n}`);
      const on: number = eventTime(plan.events, `treadContact${n}`);
      assert.ok(landed < off &&
          off < on &&
          Math.abs(on - landed - climb / 5) <= 0.25 * (climb / 5), `step ${n} lifts before it lands, within a quarter of its even share`);
      landed = on;
    }
    assert.ok(nclose(landed, climb, 1e-6), "the last step lands at the arrival");

    // 3. No plant under a swinging foot. Step over step from the right: the
    // right foot takes steps 1, 3 and 5, the left 2 and 4.
    const sides: readonly ("left" | "right")[] = [
      "right",
      "left",
      "right",
      "left",
      "right",
    ];
    sides.forEach((side: "left" | "right", j: number): void => {
      const middle: number =
        (eventTime(plan.events, `toeOff${j + 1}`) +
          eventTime(plan.events, `treadContact${j + 1}`)) /
        2;
      assert.ok(!plan.contacts.some(
          (c: IAutoMovieMotionHumanPreparedContact): boolean =>
            c.part === `${side}Foot` &&
            c.kind === "plant" &&
            c.start * plan.end <= middle &&
            middle <= c.end * plan.end,
        ), `the ${side} foot bears nothing in the middle of step ${j + 1}`);
    });

    // 4. Both feet on the last tread.
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const demand = body.poseResolution.prepareBones(["leftFoot", "rightFoot"]);
    const start = demand.map(display(plan.posture(0)));
    const end = demand.map(display(plan.posture((climb + plan.end) / 2)));
    for (const foot of ["leftFoot", "rightFoot"] as const) {
      const i = AutoMovieEngineBoneIndex[foot];
      assert.ok(nclose(
          end[i]!.worldPosition.y - start[i]!.worldPosition.y,
          4 * 0.17,
          LANDING,
        ), `the ${foot} ends four risers up`);
    }

    // 5. Another seed times the steps otherwise, and replays itself.
    const toeOffs = (p: ReturnType<typeof climbed>): number[] =>
      [1, 2, 3, 4, 5].map((n: number): number =>
        eventTime(p.events, `toeOff${n}`),
      );
    const other = climbed(body, params, "other");
    assert.ok(toeOffs(other).some(
        (t: number, j: number): boolean => Math.abs(t - toeOffs(plan)[j]!) > 1e-6,
      ), "another seed times the steps otherwise");
    assert.deepEqual(toeOffs(climbed(body, params, "other")), toeOffs(other), "the same seed replays its step times");

    // 6. A riser the body cannot climb, whatever the seed.
    for (const seed of ["unit", "other"]) {
      const invalid: Pick<IAutoMovieMotionHumanStep.IClimb<"end">, "count" | "riser"> = {
        count: 2,
        riser: 0.4 * body.measure.hipHeight,
      };
      const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, invalid, { seed });
      const phases: IAutoMovieMotionHumanPhases<"start" | "climb" | "end"> =
        requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
          phases: [{ name: "climb", length: 2, fixed: true }],
        }));
      const finding: IAutoMovieMotionError = readMotionFinding(AutoMovieMotionHumanStep.climb(context, {
        ...invalid,
        phases,
        end: "end",
      }));
      assert.equal(finding.axis, "riser", `a steep riser is refused on riser (${seed})`);
      const dimensions: ReturnType<typeof AutoMovieMotionHumanStep.climb<"start" | "climb" | "end">> =
        AutoMovieMotionHumanStep.climb(context, { ...invalid, tread: 0, phases, end: "end" });
      assert.equal(dimensions.success, false);
      assert.equal(dimensions.value, null);
      assert.deepEqual(
        dimensions.errors.map((error: IAutoMovieMotionError): string => error.axis),
        ["riser", "tread"],
      );
      const rail: ReturnType<typeof AutoMovieMotionHumanStep.climb<"start" | "climb" | "end">> =
        AutoMovieMotionHumanStep.climb(context, {
          count: 2,
          phases,
          end: "end",
          rail: { hand: "left", point: "handrail" },
        });
      assert.equal(rail.success, false);
      assert.equal(rail.value, null);
      assert.equal(rail.errors[0]?.axis, "rail.point");
      assert.equal(rail.errors[0]?.value, "handrail");
    }
  });

  test("refuses an absent moving flight before any tread contacts", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { offset: 7 });
    const phases: IAutoMovieMotionHumanPhases<"start" | "climb" | "end"> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "climb", length: 2, fixed: true }],
      }));
    const planned: ReturnType<typeof AutoMovieMotionHumanStep.climb<"start" | "climb" | "end">> =
      AutoMovieMotionHumanStep.climb(context, { count: 2, phases, end: "end", on: "escalator" });
    assert.equal(planned.success, false);
    assert.equal(planned.value, null);
    const finding: IAutoMovieMotionError = readMotionFinding(planned);
    assert.deepEqual(
      [finding.kind, finding.axis, finding.value, finding.location.filmTime],
      ["affordance", "prop", "escalator", 7],
    );
  });
});

/**
 * Measure the displayed landing and floor plants of a cross-behind step.
 *
 * Scenarios:
 * 1. The right foot clears the floor and lands the requested distance to the
 *    left of the left ankle, its toe behind the left heel.
 * 2. The left footprint holds through the swing. Both hold after landing.
 * 3. A zero cross and a zero swing window refuse on their own inputs.
 *
 */
describe("step cross", () => {
  test("Measure the displayed landing and floor plants of a cross-behind step", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "move" | "land"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "move", length: 0.7, fixed: true, event: false },
        { name: "land", length: 0.4, fixed: true, event: false },
      ],
    }));
    const by: number = 0.02;
    const props = { phases, side: "right", time: "land", by } as const;
    const step: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanStep.cross(context, props));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: step,
      parts: [],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(
      body,
      context.entry.pose,
    );
    const heel: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.sockets.heelLeft;
    const toe: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.sockets.toeRight;
    const leftHeel = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
      heel,
    );
    const rightToe = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
      toe,
    );
    const bones = body.poseResolution.prepareBones([
      "leftFoot",
      "rightFoot",
      heel.bone,
      toe.bone,
    ]);
    const at = (t: number): IAutoMovieResolvedBones =>
      bones.map(display(read(t, [], undefined, context.entry.posture)));
    const entry: IAutoMovieResolvedBones = at(0);
    const swing: IAutoMovieResolvedBones = at(0.53);
    const land: IAutoMovieResolvedBones = at(0.7);
    const held: IAutoMovieResolvedBones = at(1);
    const left: IAutoMovieVector3 = land[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition;
    const right: IAutoMovieVector3 = land[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition;
    const tolerance: number = AutoMovieEngineFilmTolerance.SITE;

    assert.deepEqual(motion.events, [{ name: "land", time: 0.7 }], "one landing event at the authored second");
    assert.ok(nclose(right.x - left.x, by, tolerance), "the crossed ankle clears the supporting ankle's line by the requested metres");
    assert.ok(rightToe(swing[AutoMovieEngineBoneIndex[toe.bone]]!).y >
        rightToe(entry[AutoMovieEngineBoneIndex[toe.bone]]!).y + tolerance &&
      rightToe(land[AutoMovieEngineBoneIndex[toe.bone]]!).z <
        leftHeel(land[AutoMovieEngineBoneIndex[heel.bone]]!).z - tolerance &&
      nclose(
        rightToe(land[AutoMovieEngineBoneIndex[toe.bone]]!).y,
        rightToe(entry[AutoMovieEngineBoneIndex[toe.bone]]!).y,
        tolerance,
      ), "the crossed toe lifts, then lands behind the supporting heel at floor height");
    assert.ok(vclose(left, entry[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition, tolerance) &&
      vclose(left, swing[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition, tolerance) &&
      vclose(left, held[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition, tolerance) &&
      vclose(right, held[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition, tolerance), "the support holds through the swing and both ankles hold after landing");
    assert.ok(motion.contacts.some(({ part, kind, start, end, support }): boolean =>
        part === "rightFoot" && kind === "plant" && support.kind === "ground" &&
        nclose(start * phases.end, 0.7, 1e-12) && end === 1), "the stepping foot has a ground plant starting at landing");
    const zero = AutoMovieMotionHumanStep.cross(context, { ...props, by: 0 });
    const immediate = AutoMovieMotionHumanStep.cross(context, { ...props, time: "start" });
    assert.ok(!zero.success && zero.value === null && !immediate.success && immediate.value === null);
    assert.deepEqual([zero.errors[0]?.kind, zero.errors[0]?.axis, immediate.errors[0]?.kind, immediate.errors[0]?.axis], ["parameter", "by", "parameter", "time"], "zero distance and window refuse");
  });
});

/**
 * Follow keeps a placed native walk's displacement and contact clock.
 *
 * Scenarios:
 *
 * 1. A follower offset to the side uses the same walk after mapping film
 *    seconds to a different action clock, then holds the final stance.
 * 2. A stationary anchored partner leaves the follower's entry in place.
 * 3. A subject alone, another subject's anchor and an interrupted walk refuse
 *    during preparation.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the shared clock, held stance, and three anchor refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Calls Step.follow on the public Step.locomote result and reads both displayed stances through the evaluator.
 * @evidence contracts/development/testing.md#independent-expectations Rigid translation preserves the supplied spacing and the named footfalls occur at the same film second by construction.
 */
describe("step follow", () => {
  test("Follow keeps a placed native walk's displacement and contact clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const leader: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { subject: "leader", offset: 8 },
    );
    const leaderPhases: IAutoMovieMotionHumanPhases<"start" | "end" | "waiting" | "walking"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(leader, {
      phases: [
        { name: "waiting", length: 0.5, fixed: true },
        { name: "walking", length: 3, fixed: true },
      ],
    }));
    const walk: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      leader,
      {
        phases: leaderPhases,
        base: requireMotionValue(AutoMovieMotionHumanStep.locomote(leader, {
          phases: leaderPhases,
          mode: "walk",
          path: [{ x: 0, y: 0, z: 1.25 }],
          start: "walking",
          end: "end",
        })),
        parts: [],
      },
    ));
    const still: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      leader,
      {
        phases: leaderPhases,
        base: AutoMovieMotionHumanBase.entered(leader, { phases: leaderPhases }),
        parts: [],
      },
    ));
    const placed: IAutoMovieMotionHumanPlacedAction = {
      subject: leader.subject,
      name: "walk",
      family: "walk",
      params: {},
      motion: walk,
      offset: leader.offset,
      entryTime: leader.offset,
      end: leader.offset + walk.end,
    };
    const spacing: IAutoMovieVector3 = { x: 0.8, y: 0, z: 0 };
    const partnerPlan: IAutoMovieMotionHumanActionPlan = {
      end: walk.end,
      events: [],
      contacts: [],
      posture: (): never => {
        throw new Error("follow must use the anchored tracks");
      },
    };
    const follower: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        subject: "follower",
        offset: 8.25,
        at: spacing,
        partners: [{ subject: leader.subject, body, plan: partnerPlan }],
        actions: {
          walk: placed,
          still: { ...placed, motion: still },
          wrong: { ...placed, subject: "another actor" },
          cut: { ...placed, end: placed.end - 0.25 },
        },
      },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "waiting" | "following" | "settled"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(follower, {
      phases: [
        { name: "waiting", length: 0.25, fixed: true },
        { name: "following", length: 3, fixed: true },
        { name: "settled", length: 0.5, fixed: true },
      ],
    }));
    const props = {
      phases,
      partner: leader.subject,
      start: "following",
      end: "settled",
    } as const;
    const followed: ReturnType<typeof AutoMovieMotionHumanStep.follow> = AutoMovieMotionHumanStep.follow(
      follower,
      { ...props, anchor: "walk" },
    );
    assert.ok(followed.success);
    const follow: IAutoMovieMotionHumanPreparedPart = followed.value;
    const base: IAutoMovieMotionHumanPreparedPart =
      AutoMovieMotionHumanBase.entered(follower, { phases });
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      follower,
      { phases, base, parts: [follow] },
    ));
    const leaderAt = AutoMovieMotionHumanEvaluator.prepareRead(body, walk);
    const followerAt = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = motionActionContext.prepareDisplay(body);
    const marks: readonly IAutoMovieMotionEvent[] = walk.events.filter(
      ({ name }): boolean => /(?:ToeOff|HeelStrike)\d+$/.test(name),
    );
    assert.ok(marks.length > 0 && marks.length === follow.events.length &&
      marks.every(({ name, time }): boolean => follow.events.some((event): boolean =>
        event.name === name && nclose(event.time + follower.offset, time + leader.offset, 1e-9),
      )), "the follower keeps the leader's named footfalls in film time");
    for (const time of [3.4, 1.17, 0.5, 2.13, 1.17]) {
      const across = leaderAt(time, []);
      const behind = followerAt(time - 0.25, []);
      assert.ok(vclose(behind.root, AutoMovieEngineVector3.add(across.root, spacing)), "the root offset is the entry spacing");
      const acrossBones = display(across).bones;
      const behindBones = display(behind).bones;
      for (const foot of ["leftFoot", "rightFoot"] as const) {
        const index: number = AutoMovieEngineBoneIndex[foot];
        assert.ok(vclose(
            behindBones[index]!.worldPosition,
            AutoMovieEngineVector3.add(acrossBones[index]!.worldPosition, spacing),
          ), `the ${foot} follows the translated ankle path`);
      }
    }
    assert.ok(vclose(followerAt(3.5, []).root, followerAt(3.24, []).root), "the settled root holds past the following window");
    assert.ok(["leftFoot", "rightFoot"].every((part): boolean =>
        follow.contacts.some(
          (contact): boolean => contact.part === part && contact.end === 1,
        ),
      ), "both final plants hold through the follower's phase end");
    const stationary: ReturnType<typeof AutoMovieMotionHumanStep.follow> =
      AutoMovieMotionHumanStep.follow(follower, { ...props, anchor: "still" });
    assert.ok(stationary.success);
    assert.deepEqual(stationary.value.tracks.length, 0, "a stationary grounded leader needs no new track");
    for (const anchor of [undefined, "wrong", "cut"]) {
      const refused: ReturnType<typeof AutoMovieMotionHumanStep.follow> = AutoMovieMotionHumanStep.follow(follower, {
        ...props,
        ...(anchor === undefined ? {} : { anchor }),
      });
      assert.equal(refused.success, false, `the ${anchor ?? "missing"} anchor refuses as a participant`);
      assert.equal(refused.value, null);
      assert.equal(refused.errors[0]?.kind, "participant");
      assert.equal(refused.errors[0]?.axis, "anchor");
    }
  });
});

/**
 * Pins a linked follower's delayed foot plants and current hand contact.
 *
 * Scenarios:
 *
 * 1. A neutral wrist on the wider delayed walk exceeds its reach margin.
 * 2. At the closer stance, bending the elbow alone asks for a wrist
 *    attitude that misses the opening contact.
 * 3. The follower prepares an abducted, bent arm beside the leader. Its
 *    stance replays on the delayed clock while the hand holds the leader's
 *    present palm.
 * 4. Early release conflicts with the delayed closing foot plant.
 * 5. A prepared spring shifts both displayed walking roots reciprocally
 *    without changing the delayed footfalls, foot paths or joined hands.
 * 6. A compliant hold cannot release before those footfalls finish.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the two clocks, retained hand contact and incompatible release.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the linked part through public authoring and compares displayed palm and root positions in shuffled order.
 * @evidence contracts/development/testing.md#independent-expectations The authored delay fixes the event offset, the opening marks fix the stance displacement, and the leader's present palm fixes the retained contact. The cosine rule at 30 degrees of elbow flexion sets the wrist limit.
 */
describe("step follow timed link", () => {
  test("Pins a linked follower's delayed foot plants and current hand contact", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const leader = motionActionContext(
      body,
      {},
      { subject: "leader", offset: 8 },
    );
    const leaderPhases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "walk"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(leader, {
      phases: [
        { name: "wait", length: 0.5, fixed: true },
        { name: "walk", length: 3, fixed: true },
      ],
    }));
    const leaderBase = requireMotionValue(AutoMovieMotionHumanStep.locomote(leader, {
      phases: leaderPhases,
      mode: "walk",
      path: [{ x: 0, y: 0, z: 1.25 }],
      armSwing: 0,
      start: "walk",
      end: "end",
    }));
    const raised: IAutoMovieMotionHumanPosture = {
      ...leader.entry.posture,
      joints: { leftLowerArm: [65, 0, 0] },
      limbs: {},
    };
    const arm: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.keys(leader, {
      phases: leaderPhases,
      channels: ["leftArm"],
      keys: [
        { time: "start", posture: raised },
        { time: "end", posture: raised },
      ],
    }));
    const leaderMotion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(leader, {
      phases: leaderPhases,
      base: leaderBase,
      parts: [arm],
    }));
    const placed: IAutoMovieMotionHumanPlacedAction = {
      subject: leader.subject,
      name: "walk",
      family: "walk",
      params: {},
      motion: leaderMotion,
      offset: leader.offset,
      entryTime: leader.offset,
      end: leader.offset + leaderMotion.end,
    };
    const readLeader = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      leaderMotion,
    );
    const display = motionActionContext.prepareDisplay(body);
    function leaderAt(t: number): IAutoMovieMotionHumanPosture {
      return readLeader(
        Math.min(t, leaderMotion.end - 1e-9),
        [],
        undefined,
        leader.entry.posture,
      );
    }
    function palm(at: IAutoMovieMotionHumanPosture, side: "left" | "right"): IAutoMovieVector3 {
      const bone = display(at).bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!;
      const region: "palmLeft" | "palmRight" = side === "left"
        ? "palmLeft"
        : "palmRight";
      return AutoMovieEngineRigidTransform.preparePoint(AutoMovieEngineRigidTransform.bone(bone))(
        body.surfaces.regions[region].point,
      );
    }
    const leaderOpening: IAutoMovieMotionHumanPosture = leaderAt(0.5);
    const target: IAutoMovieVector3 = palm(leaderOpening, "left");
    const restShoulder: IAutoMovieVector3 = display(leader.entry.posture)
      .bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const outside: number = Math.sign(target.x - leaderOpening.root.x);
    function followerAt(
      across: number,
      ahead: number,
    ): IAutoMovieMotionHumanActionContext {
      return motionActionContext(
        body,
        {},
        {
          subject: "follower",
          offset: 8.25,
          at: {
            x: target.x - restShoulder.x + outside * across,
            y: 0,
            z: target.z - restShoulder.z + ahead,
          },
          actions: { walk: placed },
          partners: [
            {
              subject: leader.subject,
              body,
              plan: {
                end: placed.end,
                events: [],
                contacts: [],
                posture: (film: number): IAutoMovieMotionHumanPosture =>
                  leaderAt(film - leader.offset),
              },
            },
          ],
        },
      );
    }
    const follower: IAutoMovieMotionHumanActionContext = followerAt(0.09, 0.025);
    const delay: number = 0.125;
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "link" | "settle"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(follower, {
      phases: [
        { name: "wait", length: 0.25, fixed: true },
        { name: "link", length: 3, fixed: true },
        { name: "settle", length: 0.5, fixed: true },
      ],
    }));
    const props = {
      phases,
      partner: leader.subject,
      anchor: "walk",
      delay,
      role: "follow",
      start: "link",
      holds: [
        {
          kind: "bear",
          effector: { type: "hand", side: "right" },
          on: { type: "site", site: "palmLeft" },
        },
      ],
    } as const;
    const farLink: ReturnType<typeof AutoMovieMotionHumanMeeting.link> =
      AutoMovieMotionHumanMeeting.link(followerAt(0.18, -0.12), props);
    assert.equal(farLink.success, false);
    const beyond = farLink.errors[0];
    assert.ok(farLink.value !== null && farLink.value.events.length > 0);
    assert.ok(farLink.value.contacts.every(({ part }) => part === "leftFoot" || part === "rightFoot"));
    const { upperArm, forearm } = body.measure;
    const wristLimit: number = Math.sqrt(
      upperArm ** 2 +
        forearm ** 2 +
        2 * upperArm * forearm * Math.cos(Math.PI / 6),
    );
    assert.ok(beyond?.kind === "reach" && beyond.axis === "holds[0]" &&
        typeof beyond.value === "number" && beyond.value > wristLimit &&
        beyond.feasible?.kind === "range" && beyond.feasible.minimum === 0 &&
        beyond.feasible.maximum !== null &&
        nclose(beyond.feasible.maximum, wristLimit, 1e-9), "a neutral wrist on the wider walk exceeds the elbow's extension margin");

    const bent: IAutoMovieMotionHumanPosture = {
      ...follower.entry.posture,
      joints: { ...follower.entry.posture.joints, rightLowerArm: [65, 0, 0] },
      limbs: {},
    };
    function approachAt(
      posture: IAutoMovieMotionHumanPosture,
    ): IAutoMovieMotionHumanPreparedPart {
      return requireMotionValue(AutoMovieMotionHumanPose.keys(follower, {
        phases,
        channels: ["rightArm"],
        keys: [
          { time: "start", posture },
          { time: "end", posture },
        ],
      }));
    }
    const bentLink: IAutoMovieMotionHumanActionContext =
      AutoMovieMotionHumanAuthoring.over(follower, [approachAt(bent)]);
    const bentResult: ReturnType<typeof AutoMovieMotionHumanMeeting.link> =
      AutoMovieMotionHumanMeeting.link(bentLink, props);
    assert.equal(bentResult.success, false);
    const missed = bentResult.errors[0];
    const contactTolerance: number = 1e-6;
    assert.ok(missed?.kind === "reach" &&
        missed.axis === "holds[0]" &&
        typeof missed.value === "number" &&
        missed.value > contactTolerance &&
        missed.feasible?.kind === "range" &&
        missed.feasible.maximum === contactTolerance &&
        missed.reason.includes(`at ${phases.time("link")} s`), "the elbow-only pose misses the opening contact with its authored wrist attitude");
    const approach: IAutoMovieMotionHumanPreparedPart = approachAt({
      ...bent,
      joints: {
        ...bent.joints,
        rightUpperArm: [0, 25, 0],
        rightLowerArm: [45, 0, 0],
      },
    });
    const linked = AutoMovieMotionHumanAuthoring.over(follower, [approach]);
    const linkedResult: ReturnType<typeof AutoMovieMotionHumanMeeting.link> = AutoMovieMotionHumanMeeting.link(
      linked,
      props,
    );
    assert.ok(linkedResult.success);
    const part: IAutoMovieMotionHumanPreparedPart = linkedResult.value;
    const base = AutoMovieMotionHumanBase.entered(follower, { phases });
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(follower, {
      phases,
      base,
      parts: [approach, part],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const frames = motion.inputs.map(({ target }) =>
      AutoMovieMotionHumanFrame.prepareSample(follower, { target }),
    );
    const marks: readonly IAutoMovieMotionEvent[] = leaderMotion.events.filter(
      ({ name }): boolean => /(?:ToeOff|HeelStrike)\d+$/.test(name),
    );
    assert.ok(marks.length > 0 && marks.length === part.events.length &&
      marks.every(({ name, time }): boolean => part.events.some((event): boolean =>
        event.name === name && nclose(
          event.time + follower.offset, time + leader.offset + delay, 1e-9,
        ),
      )), "every displayed follower footfall keeps the authored lag");
    const shift: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      follower.entry.posture.root,
      leaderOpening.root,
    );
    const footfalls: readonly number[] = marks.flatMap(({ time }): number[] => {
      const local: number = time + leader.offset - follower.offset;
      return [local, local + delay];
    });
    for (const t of [phases.time("link"), phases.end, ...footfalls]) {
      const at: IAutoMovieMotionHumanPosture = read(
        t,
        frames.map((frame: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample =>
          requireMotionValue(frame(t))),
        undefined,
        follower.entry.posture,
      );
      assert.ok(AutoMovieEngineVector3.distance(
          palm(at, "right"),
          palm(leaderAt(t + follower.offset - leader.offset), "left"),
        ) <= contactTolerance, `the displayed palms meet within the contact tolerance at the ${t} s key`);
    }
    for (const t of [2.4, 0.29, 1.4, 3.5, 0.42, phases.end, 1.4]) {
      const at: IAutoMovieMotionHumanPosture = read(
        t,
        frames.map((frame: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample =>
          requireMotionValue(frame(t))),
        undefined,
        follower.entry.posture,
      );
      const leaderTime: number = t + follower.offset - leader.offset;
      const source: IAutoMovieMotionHumanPosture = leaderAt(
        Math.max(0.5, leaderTime - delay),
      );
      assert.ok(vclose(
          at.root,
          AutoMovieEngineVector3.add(source.root, shift),
          AutoMovieEngineFilmTolerance.REFINEMENT,
        ), `the stance follows the delayed root at ${t} s`);
      assert.ok(vclose(
          palm(at, "right"),
          palm(leaderAt(leaderTime), "left"),
          AutoMovieEngineFilmTolerance.SITE,
        ), `the palm stays on the current leader at ${t} s`);
    }
    const prematurelyEnded: ReturnType<typeof AutoMovieMotionHumanMeeting.link> =
      AutoMovieMotionHumanMeeting.link(linked, { ...props, end: "settle" });
    assert.equal(prematurelyEnded.success, false);
    const early = prematurelyEnded.errors[0];
    assert.ok(early?.kind === "parameter" && early.axis === "end", "release must admit the delayed ending plant");

    const leaderPairedClock: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "walk" | "settle"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(leader, {
      phases: [
        { name: "wait", length: 0.5, fixed: true },
        { name: "walk", length: 3, fixed: true },
        { name: "settle", length: 0.5, fixed: true },
      ],
    }));
    const pairedWalk = requireMotionValue(AutoMovieMotionHumanStep.locomote(leader, {
      phases: leaderPairedClock,
      mode: "walk",
      path: [{ x: 0, y: 0, z: 1.25 }],
      armSwing: 0,
      start: "walk",
      end: "settle",
    }));
    const pairedArm: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.keys(leader, {
      phases: leaderPairedClock,
      channels: ["leftArm"],
      keys: [
        { time: "start", posture: raised },
        { time: "end", posture: raised },
      ],
    }));
    const followerPairedClock: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "link" | "releaseEarly" | "settle"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(follower, {
      phases: [
        { name: "wait", length: 0.25, fixed: true },
        { name: "link", length: 0.25, fixed: true },
        { name: "releaseEarly", length: 2.75, fixed: true },
        { name: "settle", length: 0.5, fixed: true },
      ],
    }));
    const preload: number = 0.012;
    const pairInput: IAutoMovieMotionHumanMeeting.ILinkPair<"wait" | "link" | "settle" | "releaseEarly" | "start" | "end"> = {
      leader: {
        context: AutoMovieMotionHumanAuthoring.over(leader, [pairedArm]),
        phases: leaderPairedClock,
        walk: pairedWalk,
      },
      follower: {
        context: linked,
        phases: followerPairedClock,
        start: "link",
        end: "end",
        holds: props.holds,
      },
      compliance: { delay, frequency: 1, damping: 1 },
      restOffset: { x: shift.x + preload, y: 0, z: shift.z },
    };
    const tooShort = AutoMovieMotionHumanMeeting.prepareLinkPair({
      ...pairInput,
      follower: { ...pairInput.follower, end: "releaseEarly" },
    });
    assert.equal(tooShort.success, false);
    assert.equal(tooShort.value, null);
    assert.ok(tooShort.errors[0]?.kind === "parameter" && tooShort.errors[0].axis === "end", "compliance refuses a hold shorter than its delayed gait");

    const preparedPair = AutoMovieMotionHumanMeeting.prepareLinkPair(pairInput);
    assert.ok(preparedPair.success);
    const pair = preparedPair.value;
    const pairedLeader: ReturnType<typeof AutoMovieMotionHumanMeeting.link> = AutoMovieMotionHumanMeeting.link(leader, { pair });
    assert.ok(pairedLeader.success);
    const coupledLeader: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(leader, {
      phases: leaderPairedClock,
      base: pairedLeader.value,
      parts: [],
    }));
    const coupledLeaderRead = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      coupledLeader,
    );
    const nominalLeader: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(leader, {
      phases: leaderPairedClock,
      base: pairedWalk,
      parts: [pairedArm],
    }));
    const nominalLeaderRead = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      nominalLeader,
    );
    const pairedContext = motionActionContext(
      body,
      {},
      {
        subject: follower.subject,
        offset: follower.offset,
        posture: follower.entry.posture,
        pose: follower.entry.pose,
        partners: [
          {
            subject: leader.subject,
            body,
            plan: {
              end: leader.offset + coupledLeader.end,
              events: [],
              contacts: [],
              posture: (film: number): IAutoMovieMotionHumanPosture =>
                coupledLeaderRead(
                  film - leader.offset,
                  [],
                  undefined,
                  leader.entry.posture,
                ),
            },
          },
        ],
      },
    );
    const pairedFollower: ReturnType<typeof AutoMovieMotionHumanMeeting.link> = AutoMovieMotionHumanMeeting.link(pairedContext, { pair });
    assert.ok(pairedFollower.success);
    const coupledFollower: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(pairedContext, {
      phases: followerPairedClock,
      base: pairedFollower.value,
      parts: [],
    }));
    const coupledFollowerRead = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      coupledFollower,
    );
    const coupledFrames = coupledFollower.inputs.map(({ target }) =>
      AutoMovieMotionHumanFrame.prepareSample(pairedContext, { target }),
    );
    function pairedFollowerAt(t: number): IAutoMovieMotionHumanPosture {
      return coupledFollowerRead(
        t,
        coupledFrames.map((sample: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample =>
          requireMotionValue(sample(t))),
        undefined,
        follower.entry.posture,
      );
    }
    function pairedLeaderAt(t: number): IAutoMovieMotionHumanPosture {
      return coupledLeaderRead(t, [], undefined, leader.entry.posture);
    }
    const coupledMarks = coupledFollower.events.filter(({ name }) =>
      /(?:ToeOff|HeelStrike)\d+$/.test(name),
    );
    assert.ok(coupledMarks.length === marks.length && marks.every(({ name, time }) => coupledMarks.some((mark) =>
        name === mark.name && nclose(mark.time + follower.offset, time + leader.offset + delay, 1e-9),
      )), "compliance preserves every toe-off and heel-strike on the delayed clock");
    const angular: number = 2 * Math.PI;
    for (const t of [1.4, 0.25, 0.9, 2.7, followerPairedClock.end, 1.4]) {
      const leadTime: number = t + follower.offset - leader.offset;
      const before = nominalLeaderRead(
        leadTime,
        [],
        undefined,
        leader.entry.posture,
      );
      const after = pairedLeaderAt(leadTime);
      const followerAtTime = pairedFollowerAt(t);
      const nominalFollow = nominalLeaderRead(
        Math.max(0.5, leadTime - delay),
        [],
        undefined,
        leader.entry.posture,
      );
      const s = angular * (t - followerPairedClock.time("link"));
      const expected = preload * (1 - (1 + s) * Math.exp(-s)) / 2;
      const first = after.root.x - before.root.x;
      const second = followerAtTime.root.x - nominalFollow.root.x - shift.x;
      assert.ok(nclose(first, -expected, AutoMovieEngineFilmTolerance.REFINEMENT) &&
        nclose(second, expected, AutoMovieEngineFilmTolerance.REFINEMENT) && nclose(first + second, 0, 1e-8), `both walking roots carry their spring displacement at ${t} s`);
      assert.ok(vclose(
          palm(followerAtTime, "right"),
          palm(after, "left"),
          AutoMovieEngineFilmTolerance.SITE,
        ), `the coupled palms remain joined at ${t} s`);
      const footError = (original: IAutoMovieMotionHumanPosture, coupled: IAutoMovieMotionHumanPosture, displacement: IAutoMovieVector3): boolean => {
        const originalBones = display(original).bones;
        const coupledBones = display(coupled).bones;
        return [AutoMovieEngineBoneIndex.leftFoot, AutoMovieEngineBoneIndex.rightFoot].every(
          (bone): boolean =>
            vclose(
              coupledBones[bone]!.worldPosition,
              AutoMovieEngineVector3.add(
                originalBones[bone]!.worldPosition,
                displacement,
              ),
              AutoMovieEngineFilmTolerance.SLIP,
            ),
        );
      };
      assert.ok(footError(before, after, { x: 0, y: 0, z: 0 }) && footError(nominalFollow, followerAtTime, shift), `the spring does not drag either performer's feet at ${t} s`);
    }
    function floorRockers(
      role: string,
      motion: IAutoMovieMotionHumanPrepared,
      sample: (t: number) => IAutoMovieMotionHumanPosture,
    ): void {
      for (const socket of ["heel", "toe"] as const) {
        const plant = motion.contacts.find((contact) => contact.socket === socket &&
          contact.start > followerPairedClock.time("link") / motion.end && contact.end > contact.start);
        assert.ok(plant?.support.kind === "ground", `${role} publishes a grounded ${socket} rocker while walking`);
        if (plant === undefined) continue;
        const side: "Left" | "Right" = plant.part === "leftFoot"
          ? "Left"
          : "Right";
        const local = body.surfaces.sockets[`${socket}${side}`];
        function pointAt(time: number): IAutoMovieVector3 {
          const bone = display(
            sample(time),
          ).bones[AutoMovieEngineBoneIndex[local.bone]]!;
          return AutoMovieEngineRigidTransform.preparePoint(AutoMovieEngineRigidTransform.bone(bone))(
            local.point,
          );
        }
        const opening = pointAt(plant.start * motion.end);
        const middle = pointAt((plant.start + plant.end) * motion.end / 2);
        assert.ok(Math.abs(middle.y) <= AutoMovieEngineFilmTolerance.SLIP &&
          vclose(opening, middle, AutoMovieEngineFilmTolerance.SLIP), `${role}'s displayed ${socket} stays on its floor point during the rocker`);
      }
    }
    floorRockers(leader.subject, coupledLeader, pairedLeaderAt);
    floorRockers(follower.subject, coupledFollower, pairedFollowerAt);
  });
});

/**
 * Level locomotion can turn in place, reverse at a waypoint, or run backward.
 *
 * Scenarios:
 *
 * 1. The body waits, then turns toward a fixed world point from its standing
 *    root. The fingertips stay continuous at the start. The arrival pose
 *    holds and the feet keep their original midpoint.
 * 2. A short window refuses at the turn's published arrival second.
 * 3. An out-and-back route passes its waypoint and returns facing the way it
 *    came. Landing names remain unique. Both turns bear weight and pass audit.
 * 4. A backpedal run travels opposite its held heading with a flight interval.
 * 5. A fixed-facing walk has the same measured and placed footfall clock.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios describe the staged turn, route reversal, backpedal and fixed-facing schedule.
 * @evidence contracts/development/testing.md#behavioral-verification Read prepared events and displayed bones from public Step and Performance operations.
 * @evidence contracts/development/testing.md#independent-expectations The target bearing, ankle midpoint, signed travel and film continuity limits define the result independently of the gait solver.
 */
describe("step locomote", () => {
  async function turn(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const target: IAutoMovieVector3 = { x: 3, y: 0, z: 0 };
    const request: IRequest = {
      mode: "walk",
      facing: {
        type: "world",
        transform: {
          position: target,
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
      },
      turn: "step",
      seconds: 5,
    };
    const take: AutoMovieMotionHumanPerformance = performance(body, request);
    const segment: IAutoMovieMotionHumanSegment = action(take);
    const posture: ReturnType<typeof take.posture> = take.posture("walker");
    const start: number = segment.offset + eventSecond(segment.motion, "move");
    const arrival: number = segment.offset + eventSecond(segment.motion, "arrive");
    const deadline: number = segment.offset + eventSecond(segment.motion, "hold");
    const entry: IAutoMovieVector3 = posture(segment.entryTime).root;
    // The placement is under the standing body. Its aligned root can sit ahead.
    const bearing: number =
      (Math.atan2(target.x - entry.x, target.z - entry.z) * 180) / Math.PI;
    const waiting: number = posture(segment.offset + WAIT / 2).yaw;
    assert.ok(Math.abs(start - (segment.offset + WAIT)) <= 1e-9 &&
        yawWithin(waiting, 0) &&
        yawWithin(posture(start).yaw, 0), `turn holds the entry yaw through the start (${waiting} degrees)`);
    const arrived: ReturnType<typeof posture> = posture(arrival);
    assert.ok(start < arrival && arrival <= deadline && yawWithin(arrived.yaw, bearing), `turn faces the target by arrival (${arrived.yaw} vs ${bearing} degrees)`);
    assert.ok(deadline < segment.end &&
        yawWithin(posture((arrival + segment.end) / 2).yaw, bearing) &&
        yawWithin(posture(take.end).yaw, bearing), "the arrived heading holds through the end");
    assert.ok(Math.hypot(arrived.root.x - entry.x, arrived.root.z - entry.z) <=
        AutoMovieEngineFilmTolerance.SITE, "the turn keeps the entry root on its horizontal spot");
    const before: IAutoMovieVector3 = footMiddle(take, segment.entryTime);
    const after: IAutoMovieVector3 = footMiddle(take, take.end);
    assert.ok(Math.hypot(after.x - before.x, after.z - before.z) <=
        AutoMovieEngineFilmTolerance.SITE, "the feet close about their original midpoint");
    const bones: ReturnType<typeof take.bones> = take.bones("walker");
    const beforeEntry: IAutoMovieResolvedBones = bones(start - 1e-4);
    const afterEntry: IAutoMovieResolvedBones = bones(start + 1e-4);
    for (const bone of ["leftMiddleDistal", "rightMiddleDistal"] as const) {
      const index: number = AutoMovieEngineBoneIndex[bone];
      assert.ok(AutoMovieEngineVector3.distance(
          beforeEntry[index]!.worldPosition,
          afterEntry[index]!.worldPosition,
        ) <= AutoMovieEngineFilmTolerance.JUMP, `${bone} crosses the wait-to-gait boundary continuously`);
    }
    expectBearing(take);
    expectClean(take);

    const context: IAutoMovieMotionHumanActionContext<IRequest> =
      motionActionContext(body, request, { subject: "walker", seed: SEED });
    const localArrival: number = eventSecond(requireMotionValue(locomotion(context)), "arrive");
    const short: IRequest = { ...request, seconds: 0.01 };
    const failure: IAutoMovieMotionError = readMotionFinding(locomotion({ ...context, params: short }));
    assert.ok(failure.kind === "parameter" &&
        failure.axis === "end" &&
        failure.feasible?.kind === "range" &&
        Math.abs((failure.feasible.minimum ?? 0) - localArrival) <= 1e-9, "the short window reports the earliest end in action seconds");
  }

  /**
   * A 180-degree path reversal reaches its waypoint before returning.
   *
   * Scenarios:
   *
   * 1. An out-and-back route travels outward and turns back toward the start.
   *    Its numbered landings remain unique in the action's clock.
   * 2. Support stays continuous and the public take audit accepts the motion.
   */
  async function reversal(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const waypoint: number = 2;
    const take: AutoMovieMotionHumanPerformance = performance(body, {
      mode: "walk",
      path: [{ x: 0, y: 0, z: waypoint }, ZERO],
      seconds: 10,
    });
    const segment: IAutoMovieMotionHumanSegment = action(take);
    const landings: readonly IAutoMovieMotionEvent[] =
      segment.motion.events.filter((event): boolean =>
        /HeelStrike\d+$/.test(event.name),
      );
    assert.ok(landings.some(
        (event): boolean =>
          Math.abs(footMiddle(take, segment.offset + event.time).z - waypoint) <=
          AutoMovieEngineFilmTolerance.SITE,
      ), "some landing reaches the reversal waypoint");
    assert.deepEqual(new Set(landings.map(({ name }) => name)).size, landings.length, "all joined landings have distinct names");
    assert.ok(Math.abs(footMiddle(take, take.end).z) <= AutoMovieEngineFilmTolerance.SITE &&
        yawWithin(take.posture("walker")(take.end).yaw, 180), "the performer returns to the origin facing -Z");
    expectBearing(take);
    expectClean(take);
  }

  /**
   * A backpedal above the backward walking limit runs at the entry heading.
   *
   * Scenarios:
   *
   * 1. The root travels in -Z while keeping its world yaw at 0 degrees.
   * 2. Between toe-off and the next heel strike there is an interval with
   *    neither foot on the ground.
   */
  async function backpedal(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const take: AutoMovieMotionHumanPerformance = performance(body, {
      mode: "backpedal",
      speed: 2.4,
      path: [{ x: 0, y: 0, z: -4 }],
      seconds: 8,
    });
    const { offset, motion }: IAutoMovieMotionHumanSegment = action(take);
    const read: ReturnType<typeof take.posture> = take.posture("walker");
    const start: number = eventSecond(motion, "move");
    const arrival: number = eventSecond(motion, "arrive");
    const middle: number = offset + (start + arrival) / 2;
    const flight: number[] = unborne(motion);
    // Difference the displayed path across a frame centred in the run.
    const halfFrame: number = 1 / 120;
    const before: IAutoMovieVector3 = read(middle - halfFrame).root;
    const after: IAutoMovieVector3 = read(middle + halfFrame).root;
    const yaw: number = (read(middle).yaw * Math.PI) / 180;
    assert.ok(Math.abs(footMiddle(take, take.end).z + 4) <=
        AutoMovieEngineFilmTolerance.SITE &&
        [...flight, start, arrival, (start + arrival) / 2].every(
          (t): boolean => yawWithin(read(offset + t).yaw, 0),
        ) &&
        read(middle).root.z < -1, "the performer runs backward while retaining +Z facing");
    assert.ok((after.x - before.x) * Math.sin(yaw) +
        (after.z - before.z) * Math.cos(yaw) <
        -AutoMovieEngineFilmTolerance.REFINEMENT, "the displayed root moves opposite its facing");
    assert.ok(flight.some((t): boolean => start < t && t < arrival), "both feet release between successive running stances");
  }

  /** A fixed-facing route keeps its measured footfall clock when placed. */
  async function fixedFacing(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const request: IAutoMovieMotionHumanStep.IMeasureLocomote = {
      mode: "walk",
      path: [{ x: 0, y: 0, z: 2 }],
      facing: { type: "yaw", yaw: 0 },
    };
    const prepared: IAutoMovieMotionHumanStep.IPreparedLocomotion =
      requireMotionValue(AutoMovieMotionHumanStep.prepareLocomote(context, request));
    const measured: IAutoMovieMotionHumanStep.ILocomoteMeasure =
      AutoMovieMotionHumanStep.measureLocomote(context, request);
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "move"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "wait", length: WAIT, fixed: true },
        { name: "move", length: prepared.end + WAIT, fixed: true },
      ],
    }));
    const window = { phases, start: "move", end: "end" } as const;
    const direct: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanStep.locomote(context, { ...request, ...window }));
    const placed: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepared.place(window));
    const landings: readonly IAutoMovieMotionEvent[] = direct.events.filter(
      ({ name }): boolean => /HeelStrike\d+$/.test(name),
    );
    assert.ok(direct.events.length === placed.events.length &&
        direct.events.every(
          ({ name, time }, i): boolean =>
            name === placed.events[i]!.name &&
            Math.abs(time - placed.events[i]!.time) <= 1e-9,
        ), "placing a prepared walk keeps the full cue order and clock");
    assert.ok(measured.success && measured.value !== null &&
        Math.abs(measured.value.duration - prepared.end) <= 1e-9 &&
        landings.length === measured.value.footfalls.length &&
        landings.every(
          ({ name, time }, i): boolean =>
            name.startsWith(`${measured.value.footfalls[i]!.side}HeelStrike`) &&
            Math.abs(time - WAIT - measured.value.footfalls[i]!.time) <= 1e-9,
        ), "the measured landings retain their order and times under placement");
  }

  interface IRequest extends IAutoMovieMotionHumanStep.IMeasureLocomote {
    seconds: number;
  }

  const WAIT: number = 0.4;

  const SEED: string = "step locomote";

  /** Give the command a nonzero placement before displaying the prepared act. */
  function locomotion(
    context: IAutoMovieMotionHumanActionContext<IRequest>,
  ): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
    const { seconds, ...request }: IRequest = context.params;
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "move" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "wait", length: WAIT, fixed: true },
        { name: "move", length: seconds, fixed: true },
        { name: "hold", length: 0.4, fixed: true },
      ],
    }));
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanStep.locomote(context, {
        ...request,
        phases,
        start: "move",
        end: "hold",
      }),
      parts: [],
    });
  }

  function performance(
    body: IAutoMovieMotionHumanBody,
    request: IRequest,
  ): AutoMovieMotionHumanPerformance {
    return new AutoMovieMotionHumanPerformance({
      seed: SEED,
      performers: [
        {
          subject: "walker",
          body,
          at: ZERO,
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      composition: AutoMovieMotionHumanChain.subject("walker").play({
        name: "walk",
        anchor: "locomote",
        template: locomotion,
        params: request,
      }).node,
    });
  }

  function action(
    take: AutoMovieMotionHumanPerformance,
  ): IAutoMovieMotionHumanSegment {
    return take.segments("walker")[0]!;
  }

  function eventSecond(
    motion: IAutoMovieMotionHumanPrepared,
    name: string,
  ): number {
    return motion.events.find((event): boolean => event.name === name)!.time;
  }

  function footMiddle(
    take: AutoMovieMotionHumanPerformance,
    t: number,
  ): IAutoMovieVector3 {
    const bones = take.bones("walker")(t);
    const left: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition;
    const right: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition;
    return {
      x: (left.x + right.x) / 2,
      y: (left.y + right.y) / 2,
      z: (left.z + right.z) / 2,
    };
  }

  function yawWithin(yaw: number, target: number): boolean {
    return (
      Math.abs(AutoMovieEngineMath.wrapDegrees(yaw - target)) <=
      AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE
    );
  }

  /** One local second in each open interval without a bearing foot. */
  function unborne(motion: IAutoMovieMotionHumanPrepared): number[] {
    const feet: readonly IAutoMovieMotionHumanPreparedContact[] =
      motion.contacts.filter(
        (contact): boolean =>
          (contact.part === "leftFoot" || contact.part === "rightFoot") &&
          (contact.kind === "plant" || contact.kind === "pivot"),
      );
    const keys: readonly number[] = [
      ...new Set([0, 1, ...feet.flatMap(({ start, end }) => [start, end])]),
    ].sort((a, b) => a - b);
    return keys.slice(1).flatMap((end, i): number[] => {
      const ratio: number = (keys[i]! + end) / 2;
      return feet.some((foot): boolean => foot.start <= ratio && ratio < foot.end)
        ? []
        : [motion.end * ratio];
    });
  }

  function expectBearing(take: AutoMovieMotionHumanPerformance): void {
    assert.deepEqual(unborne(action(take).motion).length, 0, "a foot bears throughout the stepped turn");
  }

  function expectClean(take: AutoMovieMotionHumanPerformance): void {
    const verdict: IAutoMovieMotionHumanVerdicts.IReport =
      AutoMovieMotionHumanVerdicts.read(take);
    assert.ok(verdict.clean, `the take audit is clean (${JSON.stringify(verdict.findings.slice(0, 6))})`);
  }

  test("Level locomotion can turn in place, reverse at a waypoint, or run backward", async () => {
    await turn();
    await reversal();
    await backpedal();
    await fixedFacing();
  });
});

/**
 * Hold displayed sole points on a grade through the native walk's rockers.
 *
 * Scenarios:
 *
 * 1. A walk enters on a level apron and crosses a ten-degree ramp. Its
 *    declared heel and toe plants hold, and both flat soles finish on the
 *    grade. Measure and placement share the landings' clock and terrain is
 *    never queried while sampling the prepared tracks.
 * 2. A terrain callback returning level ground preserves the ordinary walk.
 * 3. Ground friction below the grade's tangent refuses the footprint.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Describes the inclined plants, level equivalence and slipping boundary.
 * @evidence contracts/development/testing.md#behavioral-verification Measures the route and reads the displayed bones of its prepared placement.
 * @evidence contracts/development/testing.md#independent-expectations The analytic height and surface normal independently locate the planted sole points.
 */
describe("step locomote ground", () => {
  test("Hold displayed sole points on a grade through the native walk's rockers", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const route: IAutoMovieMotionHumanStep.IMeasureLocomote = {
      mode: "walk",
      speed: 0.85,
      path: [{ x: 0, y: 0, z: 1.5 }],
    };
    const ramp: number = 0.25;
    const angle: number = (10 * Math.PI) / 180;
    const slope: number = Math.tan(angle);
    const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const normal: IAutoMovieVector3 = {
      x: 0,
      y: Math.cos(angle),
      z: -Math.sin(angle),
    };
    const height = (z: number): number => Math.max(0, z - ramp) * slope;
    let reads: number = 0;
    const ground: IAutoMovieMotionGround = {
      height(_x, z) {
        ++reads;
        return height(z);
      },
      sample(_x, z) {
        ++reads;
        return { height: height(z), normal: z <= ramp ? up : normal };
      },
    };
    const request: IAutoMovieMotionHumanStep.IMeasureLocomote = {
      ...route,
      ground,
    };
    const measured: IAutoMovieMotionHumanStep.ILocomoteMeasure =
      AutoMovieMotionHumanStep.measureLocomote(context, request);
    assert.ok(measured.success && measured.value !== null, measured.success ? undefined : measured.errors[0]!.reason);
    const planned: IAutoMovieMotionHumanStep.IPreparedLocomotion =
      requireMotionValue(AutoMovieMotionHumanStep.prepareLocomote(context, request));
    assert.ok(nclose(planned.end, measured.value.duration));
    const slopeMotion: IAutoMovieMotionHumanPrepared = stepLocomoteGroundChecks.place(
      context,
      planned,
    );
    const afterPreparation: number = reads;
    const sloped: (t: number) => IAutoMovieResolvedBones = stepLocomoteGroundChecks.prepareBones(
      context,
      slopeMotion,
    );
    for (const footfall of measured.value.footfalls) {
      assert.ok(nclose(footfall.point.y, height(footfall.point.z)));
      assert.ok(slopeMotion.events.some(({ name, time }) =>
        name.startsWith(`${footfall.side}HeelStrike`) && nclose(time, footfall.time),
      ));
    }
    const end: IAutoMovieResolvedBones = sloped(slopeMotion.end);
    for (const side of ["left", "right"] as const) {
      const foot = end[AutoMovieEngineBoneIndex[`${side}Foot`]]!;
      assert.ok(
        vclose(
          AutoMovieEngineQuaternion.rotateVector(foot.worldRotation, up),
          normal,
          1e-3,
        ),
      );
    }
    stepLocomoteGroundChecks.assertPlantedFeet(body, slopeMotion, sloped, height);
    assert.equal(reads, afterPreparation);

    stepLocomoteGroundChecks.assertLevelEquivalent(context, route);
    const slick: IAutoMovieMotionHumanStep.ILocomoteMeasure =
      AutoMovieMotionHumanStep.measureLocomote(context, {
        ...route,
        ground: { ...ground, friction: () => slope / 2 },
      });
    assert.ok(
      !slick.success && slick.errors[0]!.kind === "affordance" && slick.errors[0]!.axis === "ground",
    );
  });
});

/**
 * Keep a fixed yaw as the walker travels forward up an inclined route.
 *
 * Scenarios:
 *
 * 1. Travel along +Z with a yaw offset from the route. Finished soles
 *    align to the grade at the authored yaw and the heel and toe hold.
 * 2. A height callback for a flat floor preserves the fixed-facing walk.
 * 3. A lateral or backward heading, a bend, and a moving entry still refuse.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Describes the independent yaw, support checks and unsupported neighboring routes.
 * @evidence contracts/development/testing.md#behavioral-verification Reads measured landings and placed heel and toe sockets through the public Step and evaluator commands.
 * @evidence contracts/development/testing.md#independent-expectations The planar grade and authored yaw determine the final sole frame, and flat ground must preserve the original tracks within film tolerance.
 */
describe("step locomote ground fixed facing", () => {
  test("Keep a fixed yaw as the walker travels forward up an inclined route", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const yaw: number = 12;
    const destination: IAutoMovieVector3 = { x: 0, y: 0, z: 1.5 };
    const route: IAutoMovieMotionHumanStep.IMeasureLocomote = {
      mode: "walk",
      speed: 0.85,
      path: [destination],
      facing: { type: "yaw", yaw },
    };
    const angle: number = (10 * Math.PI) / 180;
    const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const normal: IAutoMovieVector3 = {
      x: 0,
      y: Math.cos(angle),
      z: -Math.sin(angle),
    };
    const grade: number = Math.tan(angle);
    const apron: number = 0.25;
    const height = (z: number): number => Math.max(0, z - apron) * grade;
    let reads: number = 0;
    const ground: IAutoMovieMotionGround = {
      height(_x, z) {
        ++reads;
        return height(z);
      },
      sample(_x, z) {
        ++reads;
        return { height: height(z), normal: z <= apron ? up : normal };
      },
    };
    const request: IAutoMovieMotionHumanStep.IMeasureLocomote = {
      ...route,
      ground,
    };
    const measured: IAutoMovieMotionHumanStep.ILocomoteMeasure =
      AutoMovieMotionHumanStep.measureLocomote(context, request);
    assert.ok(measured.success && measured.value !== null, measured.success ? undefined : measured.errors[0]!.reason);
    const planned: IAutoMovieMotionHumanStep.IPreparedLocomotion =
      requireMotionValue(AutoMovieMotionHumanStep.prepareLocomote(context, request));
    assert.ok(nclose(measured.value.duration, planned.end));
    for (const { point } of measured.value.footfalls)
      assert.ok(nclose(point.y, height(point.z), AutoMovieEngineFilmTolerance.SITE));
    const motion: IAutoMovieMotionHumanPrepared = stepLocomoteGroundChecks.place(
      context,
      planned,
    );
    const afterPreparation: number = reads;
    const sloped: (t: number) => IAutoMovieResolvedBones = stepLocomoteGroundChecks.prepareBones(
      context,
      motion,
    );
    const last: IAutoMovieResolvedBones = sloped(motion.end);
    for (const side of ["left", "right"] as const) {
      const { worldRotation } = last[AutoMovieEngineBoneIndex[`${side}Foot`]]!;
      assert.ok(
        vclose(
          AutoMovieEngineQuaternion.rotateVector(worldRotation, up),
          normal,
          1e-3,
        ),
      );
      const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        worldRotation,
        { x: 0, y: 0, z: 1 },
      );
      const heading: number = (Math.atan2(forward.x, forward.z) * 180) / Math.PI;
      assert.ok(
        nclose(heading, yaw, AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE),
      );
    }
    stepLocomoteGroundChecks.assertPlantedFeet(body, motion, sloped, height);
    assert.equal(reads, afterPreparation);

    stepLocomoteGroundChecks.assertLevelEquivalent(context, route);

    const unsupported: readonly Partial<IAutoMovieMotionHumanStep.IMeasureLocomote>[] = [
      { facing: { type: "yaw", yaw: 90 } },
      { facing: { type: "yaw", yaw: 180 } },
      {
        path: [
          { x: 0, y: 0, z: 0.5 },
          { ...destination, x: 0.4 },
        ],
      },
      { entry: "moving" },
    ];
    for (const options of unsupported) {
      const result: IAutoMovieMotionHumanStep.ILocomoteMeasure =
        AutoMovieMotionHumanStep.measureLocomote(context, {
          ...request,
          ...options,
        });
      assert.ok(
        !result.success && result.errors[0]!.kind === "parameter" && result.errors[0]!.axis === "ground",
      );
    }
  });
});

/**
 * Pin the first swing and displayed landing of an authored running lead.
 *
 * Scenarios:
 * 1. The left and right lead requests each release and land their selected
 *    foot first on a straight route, after a half-second opening hold.
 * 2. The placed landing matches the measured ankle. Repeated reads of the
 *    swing match after reading the landing and opening hold.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names both lead choices, the phase placement and the replay.
 * @evidence contracts/development/testing.md#behavioral-verification Uses the public Step commands and evaluator with a standing entry.
 * @evidence contracts/development/testing.md#independent-expectations The requested side determines the sole first swing on a straight route. The authored opening hold adds exactly half a second to each measured landing time.
 */
describe("step locomote lead", () => {
  test("Pin the first swing and displayed landing of an authored running lead", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const wait: number = 0.5;
    for (const lead of ["left", "right"] as const) {
      const request: IAutoMovieMotionHumanStep.IMeasureLocomote = {
        mode: "run",
        path: [{ x: 0, y: 0, z: 3 }],
        lead,
      };
      const measure: IAutoMovieMotionHumanStep.ILocomoteMeasure =
        AutoMovieMotionHumanStep.measureLocomote(context, request);
      assert.ok(measure.success && measure.value !== null, measure.success ? undefined : measure.errors[0]!.reason);
      const landing: IAutoMovieMotionHumanStep.ILocomoteFootfall = measure.value.footfalls[0]!;
      assert.equal(landing.side, lead);

      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "travel"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "wait", length: wait, fixed: true, event: false },
          {
            name: "travel",
            length: measure.value.duration + 0.2,
            fixed: true,
            event: false,
          },
        ],
      }));
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
        context,
        {
          phases,
          base: requireMotionValue(AutoMovieMotionHumanStep.locomote(context, {
            ...request,
            phases,
            start: "travel",
            end: "end",
          })),
          parts: [],
        },
      ));
      const lift: IAutoMovieMotionEvent = motion.events.find(({ name }) =>
        /ToeOff\d+$/.test(name),
      )!;
      const strike: IAutoMovieMotionEvent = motion.events.find(({ name }) =>
        /HeelStrike\d+$/.test(name),
      )!;
      assert.ok(lift.name.startsWith(lead) && strike.name.startsWith(lead));
      assert.ok(lift.time >= wait && lift.time < strike.time);
      assert.ok(nclose(strike.time, wait + landing.time, 1e-8));

      const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
        AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const swing: number = (lift.time + strike.time) / 2;
      const mid: IAutoMovieVector3 = ankle(lead, swing);
      assert.ok(
        !vclose(mid, context.entry.feet[lead].ankle, AutoMovieEngineFilmTolerance.SITE),
      );
      assert.ok(
        vclose(
          AutoMovieEngineVector3.horizontal(ankle(lead, strike.time)),
          landing.point,
          AutoMovieEngineFilmTolerance.SITE,
        ),
      );
      assert.ok(vclose(ankle(lead, wait / 2), context.entry.feet[lead].ankle));
      assert.ok(vclose(ankle(lead, swing), mid, 1e-9));

      function ankle(side: AutoMovieHumanSide, t: number): IAutoMovieVector3 {
        const pose = display(read(t, [], undefined, context.entry.posture));
        return body.poseResolution.resolveMap(
          pose,
        )[AutoMovieEngineBoneIndex[`${side}Foot`]]!.worldPosition;
      }
    }
  });
});

/**
 * Cut a moving gait into a turn from its displayed stance.
 *
 * Scenarios:
 * 1. Continue a walk through a bend from an independently observed flat
 *    single-foot stance. The ankle and sole stay continuous, and the route
 *    reaches the new heading.
 * 2. A cut with no ground contact or a first leg opposite the current motion
 *    refuses at the command that owns the gait.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the moving stance, physical continuation and refusal cases.
 * @evidence contracts/development/testing.md#behavioral-verification Places public Step.locomote and Cut commands in a performance and reads the displayed bones and the product's verdict.
 * @evidence contracts/development/testing.md#independent-expectations The flat stance is selected from a separate display of the source. The ground contact and geometric route endpoint define the expectations.
 */
describe("step locomote turn", () => {
  /** Select a displayed flat stance between the heel and forefoot rockers. */
  function flatSingleFootShare(
    body: IAutoMovieMotionHumanBody,
    source: IAutoMovieMotionHumanSegment,
    bones: ReturnType<AutoMovieMotionHumanPerformance["bones"]>,
  ): number | undefined {
    const { contacts, end } = source.motion;
    const tolerance: number = AutoMovieEngineFilmTolerance.RIGID;
    for (const contact of contacts) {
      if (contact.part !== "leftFoot" || contact.kind !== "plant" ||
        contact.start * end < 1 || contact.end === 1) continue;
      // A plant includes both rockers. Its midpoint can already be heel-up.
      const first: number = Math.ceil(60 * contact.start * end);
      const last: number = 60 * contact.end * end;
      for (let frame: number = first; frame < last; ++frame) {
        const time: number = frame / 60;
        const ratio: number = time / end;
        const onRight: boolean = contacts.some((other): boolean =>
          other.part === "rightFoot" && other.start <= ratio && ratio < other.end,
        );
        if (onRight) continue;
        const displayed: ReturnType<typeof bones> = bones(source.offset + time);
        const heel: IAutoMovieVector3 = sole(body, displayed, "left", "heel");
        const ball: IAutoMovieVector3 = sole(body, displayed, "left", "ball");
        if (Math.max(Math.abs(heel.y), Math.abs(ball.y), Math.abs(heel.y - ball.y)) <= tolerance)
          return ratio;
      }
    }
    return undefined;
  }

  /** Read one material sole socket on the displayed performer. */
  function sole(
    body: IAutoMovieMotionHumanBody,
    bones: ReturnType<ReturnType<AutoMovieMotionHumanPerformance["bones"]>>,
    side: AutoMovieHumanSide,
    name: "heel" | "ball",
  ): IAutoMovieVector3 {
    const socket = body.surfaces.sockets[`${name}${side === "left" ? "Left" : "Right"}`];
    return AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(socket)(
      bones[AutoMovieEngineBoneIndex[socket.bone]]!,
    );
  }

  /** Place either gait with a declared moving cut into the turn. */
  function locomote(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStep.IMeasureLocomote>,
  ): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "travel"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "travel", length: 10, fixed: true }],
    }));
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: requireMotionValue(AutoMovieMotionHumanStep.locomote(context, {
        ...context.params,
        phases,
        start: "start",
        end: "end",
      })),
      parts: [],
      interrupts: requireMotionValue(AutoMovieMotionHumanCut.table({
        rows: [
          { target: "turn", window: "anytime", blend: 0.1, keep: ["stanceFoot"] },
        ],
      })),
    }));
  }

  test("Cut a moving gait into a turn from its displayed stance", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const subject: string = "walker";
    const begin: IAutoMovieMotionHumanStep.IMeasureLocomote = {
      mode: "walk",
      path: [{ x: 0, y: 0, z: 7 }],
      turn: "step",
    };
    const scene = {
      seed: "moving-turn",
      performers: [
        {
          subject,
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" } as const,
        },
      ],
    };
    const original: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
      ...scene,
      composition: AutoMovieMotionHumanChain.subject(subject)
        .play({ name: "travel", params: begin, template: locomote }).node,
    });
    const source: IAutoMovieMotionHumanSegment = original.segments(subject)[0]!;
    const bones: ReturnType<typeof original.bones> = original.bones(subject);
    const ratio: number | undefined = flatSingleFootShare(body, source, bones);
    assert.ok(
      ratio !== undefined,
      "source displays a flat left single-foot stance while travelling",
    );
    const cut: number = source.offset + ratio * source.motion.end;
    const at: IAutoMovieVector3 = original.posture(subject)(cut).root;
    const destination: IAutoMovieVector3 = { x: at.x + 1.5, y: 0, z: at.z + 3 };
    const request: IAutoMovieMotionHumanStep.IMeasureLocomote = {
      mode: "walk",
      entry: "moving",
      turn: "step",
      path: [{ x: at.x, y: 0, z: at.z + 1.5 }, destination],
    };
    const take: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
      ...scene,
      composition: AutoMovieMotionHumanChain.subject(subject)
        .play({ name: "travel", params: begin, template: locomote })
        .until({ type: "share", ratio })
        .play({ name: "turn", params: request, template: locomote }).node,
    });
    const turned: IAutoMovieMotionHumanSegment = take.segments(subject)[1]!;
    assert.ok(Math.abs(turned.entryTime - cut) <= 1e-9);
    assert.ok(turned.context.entry.velocity.linear.z > 0);
    assert.ok(
      turned.context.entry.feet.left.planted && !turned.context.entry.feet.right.planted,
    );
    const display: ReturnType<typeof take.bones> = take.bones(subject);
    const leftBefore: IAutoMovieVector3 = sole(
      body,
      display(cut - 1e-4),
      "left",
      "ball",
    );
    const leftAfter: IAutoMovieVector3 = sole(
      body,
      display(cut + 1e-4),
      "left",
      "ball",
    );
    assert.ok(
      AutoMovieEngineVector3.distance(leftBefore, leftAfter) <= AutoMovieEngineFilmTolerance.SLIP,
    );
    const finish = take.posture(subject)(take.end);
    assert.ok(
      Math.abs(finish.yaw - 45) <= AutoMovieEngineFilmTolerance.SITE_ATTITUDE,
    );
    const report = AutoMovieMotionHumanVerdicts.read(take, 60, {
      start: cut - 0.075,
      end: cut + 0.075,
    });
    assert.ok(
      report.findings.every(
        ({ check }): boolean => check !== "jump" && check !== "slip" && check !== "skate",
      ),
      AutoMovieMotionHumanVerdicts.describe(report),
    );

    const context: IAutoMovieMotionHumanActionContext = turned.context;
    const missing = AutoMovieMotionHumanStep.measureLocomote(
      {
        ...context,
        entry: { ...context.entry, supports: [] },
      },
      request,
    );
    assert.ok(
      !missing.success && missing.errors[0]!.kind === "cut" && missing.errors[0]!.axis === "support",
    );
    const backwards = AutoMovieMotionHumanStep.measureLocomote(context, {
      ...request,
      path: [{ x: at.x, y: 0, z: at.z - 2 }],
    });
    assert.ok(!backwards.success && backwards.errors[0]!.axis === "entry");
  });
});

/**
 * Measure the displayed lead-foot landing, reach and recovery of a lunge.
 *
 * Scenarios:
 * 1. At a 90 degree heading the lead foot advances along world +X. The rear
 *    ankle stays fixed and both commanded footprints are within leg reach.
 * 2. A named return leaves after a hold and restores both feet. Without it
 *    the stance holds to the end.
 * 3. A zero swing window refuses at its landing instant. A travel request
 *    beyond the span of the legs refuses at the requested distance.
 *
 */
describe("step lunge", () => {
  test("Measure the displayed lead-foot landing, reach and recovery of a lunge", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { yaw: 90 },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "leave" | "land" | "back"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "wait", length: 0.25, fixed: true, event: false },
        { name: "leave", length: 0.5, fixed: true, event: false },
        { name: "land", length: 0.75, fixed: true, event: false },
        { name: "back", length: 0.25, fixed: true, event: false },
      ],
    }));
    const travel: number = 0.25;
    const props = {
      phases,
      side: "left",
      travel,
      start: "leave",
      time: "land",
    } as const;
    const returning: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      {
        phases,
        base: requireMotionValue(AutoMovieMotionHumanStep.lunge(context, { ...props, back: "back" })),
        parts: [],
      },
    ));
    const staying: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      {
        phases,
        base: requireMotionValue(AutoMovieMotionHumanStep.lunge(context, props)),
        parts: [],
      },
    ));
    const display = AutoMovieMotionHumanPosture.prepareDisplay(
      body,
      context.entry.pose,
    );
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, returning);
    const stay = AutoMovieMotionHumanEvaluator.prepareRead(body, staying);
    const bones = body.poseResolution.prepareBones([
      "leftUpperLeg",
      "leftLowerLeg",
      "leftFoot",
      "rightUpperLeg",
      "rightLowerLeg",
      "rightFoot",
    ]);
    const at = (t: number): IAutoMovieResolvedBones =>
      bones.map(display(read(t, [], undefined, context.entry.posture)));
    const leftIndex: number = AutoMovieEngineBoneIndex.leftFoot;
    const rightIndex: number = AutoMovieEngineBoneIndex.rightFoot;
    const entry: IAutoMovieResolvedBones = at(0);
    const left: IAutoMovieVector3 = entry[leftIndex]!.worldPosition;
    const right: IAutoMovieVector3 = entry[rightIndex]!.worldPosition;
    const wanted: IAutoMovieVector3 = { ...left, x: left.x + travel };
    const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
    const hold: IAutoMovieResolvedBones = at(0.9);
    assert.deepEqual(returning.events, [
        { name: "leave", time: 0.25 },
        { name: "land", time: 0.75 },
        { name: "back", time: 1.5 },
      ], "the two swing boundaries and recovered second are exact");
    assert.ok(vclose(at(0.75)[leftIndex]!.worldPosition, wanted, tolerance) &&
        vclose(hold[leftIndex]!.worldPosition, wanted, tolerance), "the leading ankle lands the requested metres along world +X and holds");
    assert.ok([0.5, 0.75, 1.25, 1.5].every((t): boolean =>
        vclose(at(t)[rightIndex]!.worldPosition, right, tolerance)) &&
        vclose(at(1.5)[leftIndex]!.worldPosition, left, tolerance), "the rear ankle holds through the entire lunge and the leading ankle returns");
    const atEnd: IAutoMovieResolvedBones =
      bones.map(display(stay(1.625, [], undefined, context.entry.posture)));
    assert.ok(vclose(atEnd[leftIndex]!.worldPosition, wanted, tolerance) &&
      vclose(atEnd[rightIndex]!.worldPosition, right, tolerance), "without recovery the landing holds to the end");

    const distance = AutoMovieEngineVector3.distance;
    for (const [upper, knee, foot, target] of [
      [
        AutoMovieEngineBoneIndex.leftUpperLeg,
        AutoMovieEngineBoneIndex.leftLowerLeg,
        leftIndex,
        wanted,
      ],
      [
        AutoMovieEngineBoneIndex.rightUpperLeg,
        AutoMovieEngineBoneIndex.rightLowerLeg,
        rightIndex,
        right,
      ],
    ] as const) {
      const reach: number = distance(entry[upper]!.worldPosition, entry[knee]!.worldPosition) +
        distance(entry[knee]!.worldPosition, entry[foot]!.worldPosition);
      assert.ok(distance(hold[upper]!.worldPosition, target) <= reach + tolerance, "the hip can reach its commanded plant");
    }
    const pelvis = read(0.75, [], undefined, context.entry.posture).root;
    assert.ok(nclose(pelvis.x - context.entry.posture.root.x, 0.55 * travel, tolerance), "the pelvis carries 55% of the foot's displacement");
    const instant = AutoMovieMotionHumanStep.lunge(context, { ...props, time: "leave" });
    assert.ok(!instant.success && instant.value === null);
    assert.deepEqual([instant.errors[0]?.kind, instant.errors[0]?.axis], ["parameter", "time"], "an empty swing refuses");
    const beyond = AutoMovieMotionHumanStep.lunge(context, { ...props, travel: 3 * body.measure.stature });
    assert.ok(!beyond.success && beyond.value === null);
    const issue = beyond.errors[0]!;
    assert.equal(issue.kind, "reach", "an unreachable footprint refuses");
    assert.match(issue.axis, /^(left|right)Leg\.point$/);
    assert.ok(typeof issue.value === "number" && issue.value > 0);
    assert.equal(issue.location?.filmTime, context.offset + phases.time(props.time));
  });
});

/**
 * Cross a kerb and measure both displayed soles at their authored swing times.
 *
 * Scenarios:
 * 1. Nominal swing durations follow the body-height timing law. The prepared
 *    stride uses the authored seconds, including a leading left foot.
 * 2. Each heel, ball and toe clears the kerb box by its respective margin.
 *    The feet land beyond the box and their balls hold through double support.
 *    The lead sole clears through the interior fit failure around 0.499 s.
 *    The trail sole and pelvis match across the trail-contact join.
 * 3. An overlapping swing and a kerb beyond one leg length refuse at their
 *    authored inputs. A missing prop reports the obstacle's public axis.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the authored seconds, obstacle contacts and refusal axes.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares a crossing through Step.over and reads its displayed foot sockets at the authored times.
 * @evidence contracts/development/testing.md#independent-expectations The kerb box, published swing margins, phase clock and rigid settling allowance provide separate expected bounds.
 */
describe("step over", () => {
  function prepareSole(body: IAutoMovieMotionHumanBody, side: AutoMovieHumanSide): (pose: IAutoMoviePose) => IAutoMovieVector3[] {
    const suffix: "Left" | "Right" = side === "left" ? "Left" : "Right";
    const frames: readonly IAutoMovieHumanoidSurfaces.IFrame[] = (["heel", "ball", "toe"] as const)
      .map((socket) => body.surfaces.sockets[`${socket}${suffix}`]);
    const resolve = body.poseResolution.prepareBones(
      frames.map(({ bone }) => bone),
    );
    const points = frames.map((frame) => ({
      index: AutoMovieEngineBoneIndex[frame.bone],
      place: AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
        frame,
      ),
    }));
    return (pose: IAutoMoviePose): IAutoMovieVector3[] => {
      const bones = resolve.map(pose);
      return points.map(({ index, place }) => place(bones[index]!).point);
    };
  }

  const HEIGHT: number = 0.1;

  const DEPTH: number = 0.125;

  const NEAR: number = 0.28;

  test("reports a body-specific starting range before playing the 10 cm kerb", async () => {
    const body = await humanFixtureBody("m-large");
    const kerb = AutoMovieMotionHumanObject.prop(
      "kerb",
      requireArchetypeFixture(AutoMovieArchetypeKerb.create({ kind: "kerb", height: HEIGHT })),
      { at: { x: 0, y: 0, z: 0.405 }, yaw: 180, fixed: true },
    );
    const entered = motionActionContext(body, {}, { props: [kerb] });
    const { standOff } = requireMotionValue(AutoMovieMotionHumanStep.measureOver(entered, { obstacle: "kerb" }));
    const fartherToe = Math.max(
      prepareSole(body, "left")(entered.entry.pose)[2]!.z,
      prepareSole(body, "right")(entered.entry.pose)[2]!.z,
    );
    assert.ok(nclose(standOff.minimum - standOff.actual, fartherToe - NEAR, AutoMovieEngineFilmTolerance.REFINEMENT));
    assert.ok(standOff.actual < standOff.minimum);
    const wanted = standOff.minimum + AutoMovieEngineFilmTolerance.SITE;
    const repositioned = motionActionContext(body, {}, {
      at: { x: 0, y: 0, z: standOff.actual - wanted }, props: [kerb],
    });
    const adjusted: IAutoMovieMotionHumanStep.IOverMeasure["standOff"] = requireMotionValue(AutoMovieMotionHumanStep.measureOver(repositioned, { obstacle: "kerb" })).standOff;
    assert.ok(nclose(adjusted.actual, wanted, AutoMovieEngineFilmTolerance.REFINEMENT));
    assert.ok(adjusted.minimum < adjusted.actual && adjusted.actual < adjusted.maximum);
  });

  test("Cross a kerb and measure both displayed soles at their authored swing times", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const model = requireArchetypeFixture(AutoMovieArchetypeKerb.create({ kind: "kerb", height: HEIGHT }));
    function prop(near: number): IAutoMovieMotionHumanProp {
      return AutoMovieMotionHumanObject.prop("kerb", model, {
        at: { x: 0, y: 0, z: near + DEPTH },
        yaw: 180,
        fixed: true,
      });
    }
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [prop(NEAR)],
      },
    );
    const duration: number = 2.4 * Math.sqrt(body.measure.hipHeight / (0.53 * 1.753));
    const nominal: IAutoMovieMotionHumanStep.IOverMeasure =
      requireMotionValue(AutoMovieMotionHumanStep.measureOver(context, { obstacle: "kerb" }));
    assert.ok(nclose(nominal.lead, 0.34 * duration, 1e-12) &&
      nclose(nominal.trail, 0.32 * duration, 1e-12), "the lead and trail take 34% and 32% of the nominal crossing");

    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "leadSwing" | "leadSupport" | "trailSwing" | "settled"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "wait", length: 0.25, fixed: true, event: false },
        { name: "leadSwing", length: 0.75, fixed: true, event: false },
        { name: "leadSupport", length: 0.25, fixed: true, event: false },
        { name: "trailSwing", length: 0.75, fixed: true, event: false },
        { name: "settled", length: 0.5, fixed: true, event: false },
      ],
    }));
    const props = {
      phases,
      obstacle: "kerb",
      lead: "left",
      times: {
        leadToeOff: "leadSwing",
        leadContact: "leadSupport",
        trailToeOff: "trailSwing",
        trailContact: "settled",
      },
    } as const;
    const crossing: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanStep.over(context, props));
    assert.deepEqual(crossing.events, [
        { name: "leadToeOff", time: 0.25 },
        { name: "leadContact", time: 1 },
        { name: "trailToeOff", time: 1.25 },
        { name: "trailContact", time: 2 },
      ], "the named crossing instants are the authored seconds");
    const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: crossing,
      parts: [],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, prepared);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const pose = (time: number): IAutoMoviePose =>
      display(read(time, [], undefined, context.entry.posture));
    const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
    for (const [side, start, end, margin] of [
      ["left", 0.25, 1, 0.1],
      ["right", 1.25, 2, 0.146],
    ] as const) {
      const points = prepareSole(body, side);
      const clearance: number[] = [Infinity, Infinity, Infinity];
      const crossed: boolean[] = [false, false, false];
      const times: number[] = Array.from(
        { length: 49 },
        (_, k): number => end - (end - start) * k / 48,
      );
      if (side === "left") times.push(0.498, 0.499, 0.5);
      for (const t of times)
        points(pose(t)).forEach(({ x, y, z }, i): void => {
          if (Math.abs(x) <= 0.915 / 2 && NEAR <= z && z <= NEAR + DEPTH) {
            crossed[i] = true;
            clearance[i] = Math.min(clearance[i]!, y - HEIGHT);
          }
        });
      assert.ok(crossed.every(Boolean) && clearance.every((min) => min >= margin - tolerance), `${side} sole crosses the kerb with clearances ${clearance.join(", ")}`);
      const landing: IAutoMovieVector3 = points(pose(end))[1]!;
      const follow: IAutoMovieVector3 = points(pose(end + 0.15))[1]!;
      assert.ok(landing.z > NEAR + DEPTH && Math.abs(landing.y) <= tolerance && vclose(landing, follow, tolerance), `${side} ball lands on the far floor and does not slide`);
      assert.ok(crossing.contacts.some((contact) =>
        contact.part === `${side}Foot` && contact.kind === "plant" &&
        nclose(contact.start * phases.end, end, 1e-12) && contact.end === 1), `${side} landing is declared as a plant`);
    }

    // The last swing and first settle samples meet at the prepared touchdown.
    // Read a millisecond on either side to expose a pose step at the contact.
    const contact: IAutoMoviePose = pose(2);
    const before: IAutoMoviePose = pose(1.999);
    const after: IAutoMoviePose = pose(2.001);
    const trailSole = prepareSole(body, "right");
    const atContact: IAutoMovieVector3[] = trailSole(contact);
    for (const [time, nearby] of [
      [1.999, before],
      [2.001, after],
    ] as const) {
      assert.ok(vclose(
          nearby.root!.translation,
          contact.root!.translation,
          AutoMovieEngineFilmTolerance.REFINEMENT,
        ) &&
          trailSole(nearby).every((point, index) =>
            vclose(point, atContact[index]!, AutoMovieEngineFilmTolerance.REFINEMENT),
          ), `the trailing sole and pelvis join smoothly at 2 s from ${time} s`);
    }

    const overlap = AutoMovieMotionHumanStep.over(context, {
      ...props,
      times: { ...props.times, trailToeOff: "leadSwing" },
    });
    assert.ok(!overlap.success && overlap.value === null);
    assert.deepEqual([overlap.errors[0]?.kind, overlap.errors[0]?.axis], ["parameter", "times"], "overlapping swings refuse");
    const far: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [prop(body.measure.thigh + body.measure.shank + 0.1)],
      },
    );
    const beyond = AutoMovieMotionHumanStep.over(far, props);
    assert.ok(!beyond.success && beyond.value === null);
    assert.deepEqual([beyond.errors[0]?.kind, beyond.errors[0]?.axis], ["reach", "obstacle"], "the kerb is beyond one leg length");
    const missing: ReturnType<typeof AutoMovieMotionHumanStep.measureOver> = AutoMovieMotionHumanStep.measureOver(
        {
          ...context,
          prop: (subject: string): never => {
            throw createHumanMotionAbort({
              kind: "affordance",
              axis: "prop",
              value: subject,
              reason: "the fixture has no such prop",
              fix: "add the obstacle",
            });
          },
        },
        { obstacle: "missing" },
    );
    assert.equal(missing.success, false);
    assert.equal(missing.value, null);
    assert.deepEqual([missing.errors[0]?.kind, missing.errors[0]?.axis], ["participant", "obstacle"], "missing obstacle refuses at its own axis");
  });
});

/**
 * Step measures and places the same profile and medium schedules.
 *
 * Scenarios:
 *
 * 1. The age-75 profile publishes its cohort parameters and reuses its clock
 *    when placed twice. The age-90 request returns a profile refusal.
 * 2. At identical route distance, greater water depth produces more steps.
 *    A depth above the shoulder returns a typed refusal.
 * 3. A headwind adds the force angle to the gait at full influence.
 */
describe("step profile medium", () => {
  test("Step measures and places the same profile and medium schedules", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const path: readonly IAutoMovieVector3[] = [{ x: 0, y: 0, z: 6 }];
    const route: IAutoMovieMotionHumanStep.IMeasureLocomote = {
      mode: "walk",
      path,
    };
    const profiled: IAutoMovieMotionHumanStep.IMeasureLocomote = {
      ...route,
      profile: { kind: "elderly", age: 75 },
    };
    const prepared = requireMotionValue(AutoMovieMotionHumanStep.prepareLocomote(context, profiled));
    const measured = AutoMovieMotionHumanStep.measureLocomote(context, profiled);
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "move" | "settle"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "wait", length: 0.5, fixed: true },
        { name: "move", length: prepared.end + 0.1, fixed: true },
        { name: "settle", length: 1, fixed: true },
      ],
    }));
    const place = () => requireMotionValue(prepared.place({ phases, start: "move", end: "settle" }));
    const first = place();
    const replay = place();
    assert.deepEqual(first.variations.some(({ key, value }) =>
      key === "variation.profile.step" && nclose(value, 0.5169, 1e-9),
    ) && first.variations.some(({ key, value }) =>
      key === "variation.profile.cadence" && nclose(value, 104.47, 1e-9),
    ), true, "the cohort reports its measured means");
    assert.deepEqual(measured.success && measured.value !== null && nclose(measured.value.duration, prepared.end, 1e-9), true, "measure uses the same duration as preparation");
    assert.deepEqual(first.events.every((event, index) => {
      const repeated = replay.events[index];
      return repeated !== undefined && repeated.name === event.name && nclose(repeated.time, event.time, 1e-9);
    }), true, "repeated placement keeps the landing seconds");

    const outside = AutoMovieMotionHumanStep.measureLocomote(context, {
      ...route,
      profile: { kind: "elderly", age: 90 },
    });
    assert.deepEqual(outside.success ? null : outside.errors[0]!.axis, "age", "the cohort's upper age is exclusive");

    const shallow = AutoMovieMotionHumanStep.measureLocomote(context, {
      ...route,
      medium: [{ type: "water", depth: 0.15 }],
    });
    const deep = AutoMovieMotionHumanStep.measureLocomote(context, {
      ...route,
      medium: [{ type: "water", depth: 1.2 }],
    });
    assert.deepEqual(shallow.success && deep.success &&
      shallow.value !== null && deep.value !== null &&
      deep.value.footfalls.length > shallow.value.footfalls.length && deep.value.duration > shallow.value.duration, true, "deeper wading shortens the step and lengthens the schedule");
    const tooDeep = AutoMovieMotionHumanStep.measureLocomote(context, {
      ...route,
      medium: [{ type: "water", depth: body.measure.shoulderHeight + 0.001 }],
    });
    assert.deepEqual(tooDeep.success ? null : tooDeep.errors[0]!.axis, "medium.depth", "depth above the shoulder is refused");

    const airSpeed: number = 6;
    const straight: IAutoMovieMotionHumanStep.IMeasureLocomote = {
      ...route,
      facing: { type: "yaw", yaw: 0 },
      turn: "step",
    };
    const calm = requireMotionValue(AutoMovieMotionHumanStep.prepareLocomote(context, straight));
    const windy = requireMotionValue(AutoMovieMotionHumanStep.prepareLocomote(context, {
      ...straight,
      medium: [{ type: "wind", velocity: { x: 0, y: 0, z: -airSpeed } }],
    }));
    const clock: IAutoMovieMotionHumanPhases<"start" | "end" | "walk" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "walk", length: calm.end + 0.1, fixed: true },
        { name: "hold", length: 1, fixed: true },
      ],
    }));
    function pitch(gait: IAutoMovieMotionHumanStep.IPreparedLocomotion): number {
      const base = requireMotionValue(gait.place({ phases: clock, start: "walk", end: "hold" }));
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases: clock,
        base,
        parts: [],
      }));
      return AutoMovieMotionHumanEvaluator.prepareRead(body, motion)(
        calm.end / 2,
        [],
        undefined,
        context.entry.posture,
      ).pitch;
    }
    const g: number = AutoMovieEngineGravity.STANDARD;
    const speed: number = Math.sqrt(g * body.measure.hipHeight / 4);
    const area: number = (body.measure.shoulderHeight - body.measure.hipHeight) * body.measure.shoulderHalfWidth * 2;
    const force: number = AutoMovieEngineAir.DENSITY * area * 1.28 * (speed + airSpeed) ** 2 / 2;
    const expected: number = Math.atan(force / (body.massModel.mass * g)) * 180 / Math.PI;
    assert.deepEqual(nclose(pitch(windy) - pitch(calm), expected, 1e-6), true, "headwind pitch follows the drag-to-weight angle");
  });
});

/**
 * A travel of short steps (`AutoMovieMotionHumanBase.travel`) keeps its
 * planted soles on the floor, leaves the floor nearly flat and does not dip
 * the pelvis, while a travel of full steps keeps the inverted pendulum's bob.
 * Each route is measured by `AutoMovieMotionHumanBase.route` and travelled
 * over a phase of exactly its seconds.
 *
 * On HEAD f8a0b55fa, a 15 cm walk (three steps of at most 7.5 cm) dipped the
 * root 39 mm below its start, because the pelvis bob kept the full step's
 * 4.5 cm excursion at any step length. Its toe-off kept the full step's 55°
 * push, so the flat-toed sole fell 47 mm below the floor. Both failed the
 * bounds below.
 *
 * Scenarios:
 *
 * 1. A 15 cm walk never lowers the root more than 10 mm below where it starts.
 *    A leg of length l vaulting a step s lifts the hip `l - sqrt(l^2 -
 *    (s/2)^2)`: 0.8 mm for a 7.5 cm step on a 0.85 m leg.
 * 2. A 1.5 m walk of full steps lowers the root at least 20 mm at double
 *    support: half of Perry and Burnfield's 4 to 5 cm excursion.
 * 3. In both walks, each foot's lowest displayed sole point never goes below
 *    the floor by more than 2 mm, and lies within 2 mm of it while the foot's
 *    plant window is open.
 * 4. In the 15 cm walk, the flat-toed sole (`humanFootLowest`, toes held in
 *    line with the foot) never goes 5 mm below the floor. A 7.5 cm step's push
 *    is `asin(sin 55° x 0.011) = 0.5°`, about 0.6 mm at the toe tip.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the walks, the measured points and the bounds with their derivations.
 * @evidence contracts/development/testing.md#behavioral-verification Plans each walk through the public travel owner and reads its displayed bones over time.
 * @evidence contracts/development/testing.md#independent-expectations The bounds come from the inverted pendulum's closed-form excursion and Perry and Burnfield's measured excursion, not from the planner.
 */
describe("step short", () => {
  /** The sampling step, seconds. */
  const STEP: number = 1 / 60;

  /** How far a sole may sit off the floor and still bear, metres. */
  const FLOOR: number = 0.002;

  /** What one walk's samples measured. */
  interface IWalk {
    /** The root's greatest fall below its first height, metres. */
    dip: number;

    /** The lowest displayed sole point of either foot, metres. */
    lowest: number;

    /** The largest distance from the floor of a sole inside its plant window, metres. */
    planted: number;

    /** The lowest flat-toed sole point of either foot, metres. */
    flatToed: number;
  }

  /**
   * Travel straight ahead from a quiet stand, over a phase of the route's own
   * seconds, and sample it.
   *
   * @param body The body.
   * @param distance How far ahead the travel ends, metres.
   * @returns The measurements.
   */
  function walk(body: IAutoMovieMotionHumanBody, distance: number): IWalk {
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const route: IAutoMovieMotionHumanBase.IRoute = {
      target: {
        type: "world",
        transform: {
          position: { x: 0, y: 0, z: distance },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
      },
    };
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "walk"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "walk",
          length: requireMotionValue(AutoMovieMotionHumanBase.route(context, route)).duration,
          fixed: true,
        },
      ],
    }));
    const base: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanBase.travel(context, {
      ...route,
      phases,
      start: "walk",
      end: "end",
    }));
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    const sample = (time: number) => read(
      time,
      [],
      undefined,
      context.entry.posture,
    );
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const readFoot = prepareReadHumanFoot(body);
    const flat = {
      left: prepareHumanFootLowest(body, "left"),
      right: prepareHumanFootLowest(body, "right"),
    };
    const first: number = sample(0).root.y;
    const out: IWalk = {
      dip: 0,
      lowest: Infinity,
      planted: 0,
      flatToed: Infinity,
    };
    for (let t: number = 0; t <= plan.end; t += STEP) {
      const posture: IAutoMovieMotionHumanPosture = sample(t);
      const bones = body.poseResolution.resolveMap(display(posture));
      const feet = readFoot(bones);
      out.dip = Math.max(out.dip, first - posture.root.y);
      for (const side of ["left", "right"] as const) {
        const sole: number = Math.min(
          ...feet
            .base([side])
            .map(({ y }) => y),
        );
        out.lowest = Math.min(out.lowest, sole);
        if (planted(plan, side, t / plan.end))
          out.planted = Math.max(out.planted, Math.abs(sole));
        const foot: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex[`${side}Foot`]]!;
        out.flatToed = Math.min(
          out.flatToed,
          flat[side]({
            ankle: foot.worldPosition,
            rotation: foot.worldRotation,
          }),
        );
      }
    }
    return out;
  }

  /**
   * Whether a foot's plant window is open at a share of the plan.
   *
   * @param plan The plan.
   * @param side The foot.
   * @param share The share of the plan's duration.
   * @returns Whether a plant window of that foot contains the share.
   */
  function planted(
    plan: IAutoMovieMotionHumanPrepared,
    side: AutoMovieHumanSide,
    share: number,
  ): boolean {
    return plan.contacts.some(
      (window: IAutoMovieMotionHumanPreparedContact): boolean =>
        window.part === `${side}Foot` &&
        window.kind === "plant" &&
        share >= window.start &&
        share <= window.end,
    );
  }

  test("A travel of short steps (`AutoMovieMotionHumanBase.travel`) keeps its planted soles on the floor, leaves the floor nearly flat and does not dip the pelvis, while a travel of full steps keeps the inverted pendulum's bob", async () => {
    for (const name of humanFixture.NAMES) {
      const body: IAutoMovieMotionHumanBody = await humanFixtureBody(name);
      const short: IWalk = walk(body, 0.15);
      assert.ok(short.dip <= 0.01, `${name}: a walk of short steps does not dip the root`);
      assert.ok(short.flatToed >= -0.005, `${name}: short steps leave the floor nearly flat`);
      const full: IWalk = walk(body, 1.5);
      assert.ok(full.dip >= 0.02, `${name}: a walk of full steps keeps its bob`);
      for (const [label, measured] of [
        ["short", short],
        ["full", full],
      ] as const) {
        assert.ok(measured.lowest >= -FLOOR, `${name}: no sole of the ${label} walk goes below the floor`);
        assert.ok(measured.planted <= FLOOR, `${name}: every planted sole of the ${label} walk bears on the floor`);
      }
    }
  });
});

/**
 * A fighting-stance step (`AutoMovieMotionHumanStep.shuffle`) moves each foot
 * from where the entry stood it to the same place moved by the travel, on
 * minimum-jerk progress over its window. The root follows the ankle midpoint
 * horizontally and lowers to keep the stance within reach.
 *
 * Scenarios:
 *
 * 1. Travelling 0.3 m ahead, the left first over `[lift, follow]` and the
 *    right stepping over `[follow, rest]`: each ankle stands exactly at its
 *    entry place before its window and at the entry place plus the travel
 *    from its landing to the end; at the middle of the left's window the
 *    minimum-jerk progress is 1/2, so the ankle is half way along and raised
 *    by exactly `step.clearance` (the parabola 4c·s(1−s) at s = 1/2).
 * 2. The root moves half the travel at the first landing and lowers to keep
 *    a five-degree knee bend. It restores entry height at the settled stance.
 * 3. The plants are each foot's windows on the floor as shares of the act
 *    (none of zero length), the event `step1` closes the step, and the part
 *    reports `step.clearance`.
 * 4. Two steps (`count` 2) of 0.3 s on phases of four 0.15 s phases: the
 *    second repeats the first one span later, so each ankle ends twice the
 *    travel ahead and `step2` closes the act.
 * 5. A turn of 30 degrees per step turns the root's heading by exactly 30
 *    degrees at the end.
 * 6. Refusals: no travel, turn or lead change (axis `travel`); a trailing
 *    step that lifts before the first lands (axis `follow.from`); steps that
 *    outlast the phases (axis `count`); a pivot that travels (axis `pivot`).
 * 7. An unreachable split refuses the travel before playback.
 * 8. An airborne foot lands first at the bearing foot's height, with no prior plant.
 * 9. A step without a follow holds the trailing ankle in place.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the windows, the root, the plants, the repetition, the turn and the refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Composes the shuffle's part on the entry base and samples the act's posture at the window boundaries and the window's middle.
 * @evidence contracts/development/testing.md#independent-expectations Each expected place is the entry ankle plus the travel times the minimum-jerk share, the rise the parabola's peak at half progress.
 */
describe("step shuffle", () => {
  test("reports independent shuffle options together", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const result = AutoMovieMotionHumanStep.measureLocomote(context, {
      mode: "shuffle",
      face: 35,
      entry: "moving",
      stop: "moving",
    });
    assert.ok(!result.success);
    assert.deepEqual(result.errors.map(({ path }) => path), [
      "face", "entry", "stop", "path",
    ]);
  });

  test("A fighting-stance step (`AutoMovieMotionHumanStep.shuffle`) moves each foot from where the entry stood it to the same place moved by the travel, on minimum-jerk progress over its window", async () => {
    const body = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext<object> = motionActionContext(
      body,
      {},
    );
    const phases: IAutoMovieMotionHumanPhases<"lift" | "follow" | "rest" | "start" | "end"> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "lift", length: 0.2, event: false },
          { name: "follow", length: 0.2, event: false },
          { name: "rest", length: 0.2, event: false },
        ],
      }));
    const travel: IAutoMovieVector3 = { x: 0, y: 0, z: 0.3 };
    const props: IAutoMovieMotionHumanStep.IShuffle<"lift" | "follow" | "rest" | "start" | "end"> = {
      phases,
      travel,
      first: "left",
      start: "lift",
      end: "follow",
      follow: { type: "step", start: "follow", end: "rest" },
    };
    type ReadPosture = (time: number) => IAutoMovieMotionHumanPosture;
    function compose(part: IAutoMovieMotionHumanPreparedPart, clock: IAutoMovieMotionHumanPhases<string> = phases, owner = context): ReadPosture {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(owner, {
        phases: clock,
        base: AutoMovieMotionHumanBase.entered(owner, { phases: clock }),
        parts: [part],
      }));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return (time) => read(time, [], undefined, owner.entry.posture);
    }
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const demand = body.poseResolution.prepareBones(["leftFoot", "rightFoot"]);
    function foot(posture: IAutoMovieMotionHumanPosture, side: "left" | "right") {
      return demand.map(
        display(posture),
      )[AutoMovieEngineBoneIndex[`${side}Foot`]]!.worldPosition;
    }
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanStep.shuffle(
      context,
      props,
    ));
    const plan: ReadPosture = compose(part);
    const entry = context.entry;
    const ankle = (side: "left" | "right", seconds: number): IAutoMovieVector3 =>
      foot(plan(seconds), side);
    const clearance: number = AutoMovieMotionHumanDefaults.number(context, {
      key: "step.clearance",
    }).value;
    const lift: number = phases.time("lift");
    const follow: number = phases.time("follow");
    const rest: number = phases.time("rest");
    const end: number = phases.end;
    const moved = (side: "left" | "right"): IAutoMovieVector3 =>
      AutoMovieEngineVector3.add(entry.feet[side].ankle, travel);
    // Closed-form placements: exact up to binary64 rounding of the arc.
    assert.ok(vclose(ankle("left", lift), entry.feet.left.ankle, 1e-9) &&
        vclose(ankle("left", follow), moved("left"), 1e-9) &&
        vclose(ankle("left", (rest + end) / 2), moved("left"), 1e-9) &&
        vclose(ankle("right", follow), entry.feet.right.ankle, 1e-9) &&
        vclose(ankle("right", rest), moved("right"), 1e-9), "each ankle stands at its entry place before its window and moved after it");
    const middle: IAutoMovieVector3 = ankle("left", (lift + follow) / 2);
    assert.ok(vclose(
        middle,
        AutoMovieEngineVector3.add(
          AutoMovieEngineVector3.add(
            entry.feet.left.ankle,
            AutoMovieEngineVector3.scale(travel, 0.5),
          ),
          { x: 0, y: clearance, z: 0 },
        ),
        1e-9,
      ), "half way through its window the ankle is half way along and raised by the clearance");
    const hips: IAutoMovieResolvedBones = body.poseResolution
      .prepareBones(["leftUpperLeg", "rightUpperLeg"])
      .map(entry.pose);
    const { thigh, shank }: typeof body.measure = body.measure;
    const reachSquared: number =
      thigh ** 2 + shank ** 2 + 2 * thigh * shank * Math.cos((5 * Math.PI) / 180);
    const shifted: IAutoMovieVector3 = AutoMovieEngineVector3.scale(travel, 0.5);
    function allowance(
      side: AutoMovieHumanSide,
      ankle: IAutoMovieVector3,
    ): number {
      const hip: IAutoMovieVector3 =
        hips[AutoMovieEngineBoneIndex[`${side}UpperLeg`]]!.worldPosition;
      const across: number = Math.hypot(
        hip.x + shifted.x - ankle.x,
        hip.z + shifted.z - ankle.z,
      );
      return ankle.y + Math.sqrt(reachSquared - across * across) - hip.y;
    }
    const lowered: number = Math.min(
      0,
      allowance("left", moved("left")),
      allowance("right", entry.feet.right.ankle),
    );
    assert.ok(lowered < 0 &&
        vclose(plan(lift).root, entry.posture.root, 1e-9) &&
        vclose(
          plan(follow).root,
          AutoMovieEngineVector3.add(entry.posture.root, { ...shifted, y: lowered }),
          1e-9,
        ) &&
        vclose(
          plan((rest + end) / 2).root,
          AutoMovieEngineVector3.add(entry.posture.root, travel),
          1e-9,
        ), "the root follows the ankles horizontally and only lowers to keep reach");
    const windows = (foot: "leftFoot" | "rightFoot"): (readonly [number, number])[] =>
      part.contacts!
        .filter((c: IAutoMovieMotionHumanPreparedContact): boolean => c.part === foot)
        .map((c: IAutoMovieMotionHumanPreparedContact): readonly [number, number] => [c.start, c.end]);
    const same = (
      actual: readonly (readonly [number, number])[],
      expected: readonly (readonly [number, number])[],
    ): boolean =>
      actual.length === expected.length &&
      actual.every(
        ([a, b], i: number): boolean =>
          nclose(a, expected[i]![0], 1e-12) && nclose(b, expected[i]![1], 1e-12),
      );
    assert.ok(lift === 0 &&
        same(windows("leftFoot"), [[follow / end, 1]]) &&
        same(windows("rightFoot"), [[0, follow / end], [rest / end, 1]]) &&
        part.events.length === 1 &&
        part.events[0]!.name === "step1" &&
        nclose(part.events[0]!.time, rest, 1e-12) &&
        part.defaults.some((use) => use.key === "step.clearance"), "the plants are each foot's windows on the floor, the step closes with step1, and the clearance is reported");

    // Two steps of 0.3 s each on 0.6 s phases: the second repeats the first one
    // span later.
    const halves: IAutoMovieMotionHumanPhases<"a" | "b" | "c" | "d" | "start" | "end"> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "a", length: 0.15, event: false },
          { name: "b", length: 0.15, event: false },
          { name: "c", length: 0.15, event: false },
          { name: "d", length: 0.15, event: false },
        ],
      }));
    const repeated: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanStep.shuffle(
      context,
      {
        phases: halves,
        travel,
        first: "left",
        start: "a",
        end: "b",
        follow: { type: "step", start: "b", end: "c" },
        count: 2,
      },
    ));
    const repeatedPlan = compose(repeated, halves);
    const twiceAhead = (side: "left" | "right"): IAutoMovieVector3 =>
      AutoMovieEngineVector3.add(
        entry.feet[side].ankle,
        AutoMovieEngineVector3.scale(travel, 2),
      );
    assert.ok(vclose(foot(repeatedPlan(halves.end * (1 - Number.EPSILON)), "left"), twiceAhead("left"), 1e-9) &&
        vclose(foot(repeatedPlan(halves.end * (1 - Number.EPSILON)), "right"), twiceAhead("right"), 1e-9) &&
        repeated.events.map((e) => e.name).join(",") === "step1,step2" &&
        nclose(repeated.events[1]!.time, halves.end, 1e-12), "two steps end twice the travel ahead and step2 closes the act");

    const turned: ReadPosture = compose(
      requireMotionValue(AutoMovieMotionHumanStep.shuffle(context, { ...props, turn: 30 })),
    );
    assert.ok(nclose(turned((rest + end) / 2).yaw, entry.posture.yaw + 30, 1e-9), "a turn of 30 degrees turns the root's heading by 30 degrees");

    function refused(
      result: ReturnType<typeof AutoMovieMotionHumanStep.shuffle>,
      axis: string,
      kind: IAutoMovieMotionError["kind"] = "parameter",
    ): void {
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]!.kind, kind);
      assert.equal(result.errors[0]!.axis, axis);
    }
    refused(AutoMovieMotionHumanStep.shuffle(context, { ...props, travel: { x: 0, y: 0.2, z: 0 } }), "travel");
    refused(AutoMovieMotionHumanStep.shuffle(context, {
      ...props, follow: { type: "step", start: "lift", end: "rest" },
    }), "follow.from");
    refused(AutoMovieMotionHumanStep.shuffle(context, { ...props, count: 3 }), "count");
    refused(AutoMovieMotionHumanStep.shuffle(context, { ...props, pivot: "right" }), "pivot");
    refused(AutoMovieMotionHumanStep.shuffle(context, {
      ...props, travel: { x: 0, y: 0, z: 2 * (thigh + shank) },
    }), "travel", "reach");

    // The left foot left 0.1 m in the air by an interrupted step.
    const raised: IAutoMovieMotionHumanActionContext<object> = {
      ...context,
      entry: {
        ...entry,
        feet: {
          ...entry.feet,
          left: {
            ...entry.feet.left,
            ankle: { ...entry.feet.left.ankle, y: entry.feet.left.ankle.y + 0.1 },
            planted: false,
          },
        },
      },
    };
    const landing: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanStep.shuffle(
      raised,
      {
        phases,
        travel: { x: 0, y: 0, z: 0 },
        start: "lift",
        end: "follow",
      },
    ));
    const landed = compose(landing, phases, raised);
    assert.ok(nclose(foot(landed(follow), "left").y, entry.feet.right.ankle.y, 1e-9) &&
        landing.contacts!.every(
          (c: IAutoMovieMotionHumanPreparedContact): boolean => c.part !== "leftFoot" || c.start > 0,
        ), "an airborne entry foot lands first at the bearing foot's height and bears nothing before");
    const single: ReadPosture = compose(
      requireMotionValue(AutoMovieMotionHumanStep.shuffle(context, {
        phases,
        travel,
        first: "left",
        start: "lift",
        end: "follow",
      })),
    );
    assert.ok(vclose(foot(single(follow), "left"), moved("left"), 1e-9) &&
        vclose(foot(single(follow), "right"), entry.feet.right.ankle, 1e-9), "a step without a follow keeps the trailing ankle on its plant");
  });
});

/**
 * Continue a displayed two-foot stance under gravity and Coulomb friction.
 *
 * Scenarios:
 *
 * 1. A walker settles on an incline, then both soles and the pelvis slide
 *    downhill together from rest, keeping sole attitudes and bearing windows.
 * 2. Greater friction holds the same stance and the slip command refuses.
 * 3. The same stance misses a parallel plane below its displayed soles.
 * 4. A second placed slip keeps the displayed stance and its nonzero downhill
 *    rate across the seam, then accelerates on the same ground.
 * 5. A placed uphill translation slows, reaches zero at the published time,
 *    and slides back downhill without changing its stance. A shorter window
 *    ends on the ascent. After the turn a successor receives the downhill rate.
 * 6. Adjacent slides accept an uphill and cross-slope entry, keeping both
 *    rates across the seam and turning the grade component through zero.
 * 7. The same diagonal entry on a frictionless plane preserves its transverse
 *    speed through the grade reversal.
 * 8. A planted or stationary predecessor, a missing bearing, a different or
 *    rotated plane, a clock gap and a too-short continuation are refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the entry and continuation motions and the friction, pose, plane, clock and drift refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Places both public Step commands in one film, reads the world bones and bearing windows, and exercises the incompatible entries through the same composition.
 * @evidence contracts/development/testing.md#independent-expectations Resolves the straight slide from its constant acceleration and the diagonal path from the analytic spin-free Coulomb integral, comparing world positions, both seam rates, sole attitudes and plane gaps.
 */
describe("step slip", () => {
  interface IContinuation {
    plane?: IAutoMovieRigidTransform;
    length?: number;
    gap?: number;
    velocity?: IAutoMovieVector3;
    uphill?: true;
    afterReady?: true;
    successor?: true;
    missingRightBear?: true;
  }

  test("Continue a displayed two-foot stance under gravity and Coulomb friction", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const actor: string = "walker";
    const degrees: number = 10;
    const angle: number = degrees * Math.PI / 180;
    const slope: number = Math.tan(angle);
    const apron: number = 0.25;
    const duration: number = 0.6;
    const extension: number = 0.4;
    const friction: number = 0.06;
    const reaction: IAutoMovieVector3 = {
      x: 0,
      y: Math.cos(angle),
      z: -Math.sin(angle),
    };
    const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const downhill: IAutoMovieVector3 = {
      x: 0,
      y: -Math.sin(angle),
      z: -Math.cos(angle),
    };
    const plane: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: apron },
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
        -degrees,
      ),
    };
    const ground: IAutoMovieMotionGround = {
      height: (_x, z): number => Math.max(0, z - apron) * slope,
      normal: (_x, z): IAutoMovieVector3 => z <= apron ? up : reaction,
    };
    const acceleration: number = AutoMovieEngineGravity.STANDARD *
      (Math.sin(angle) - friction * Math.cos(angle));
    const expectedRate: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      downhill,
      acceleration * duration,
    );
    const show: AutoMovieMotionHumanPerformance = film(friction, plane, {});
    const slip: IAutoMovieMotionHumanSegment | undefined = show.segments(actor)
      .find(({ name }): boolean => name === "slip");
    assert.ok(slip);
    const read: (t: number) => IAutoMovieResolvedBones = show.bones(actor);
    const opening: IAutoMovieResolvedBones = read(slip.offset);
    const next: IAutoMovieMotionHumanSegment | undefined = show.segments(actor)
      .find(({ name }): boolean => name === "continuation");
    assert.ok(next);
    assert.equal(next.entryTime, slip.end);
    for (const second of [duration, duration / 3, 0, duration / 2]) {
      const shown: IAutoMovieResolvedBones = read(slip.offset + second);
      const shift: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
        downhill,
        acceleration * second ** 2 / 2,
      );
      for (const name of ["hips", "leftFoot", "rightFoot"] as const) {
        const index: number = AutoMovieEngineBoneIndex[name];
        assert.ok(
          vclose(
            shown[index]!.worldPosition,
            AutoMovieEngineVector3.add(opening[index]!.worldPosition, shift),
            AutoMovieEngineFilmTolerance.REFINEMENT,
          ),
          `${name} displacement at ${second} s`,
        );
      }
      for (const side of ["Left", "Right"] as const) {
        const foot = shown[AutoMovieEngineBoneIndex[side === "Left"
          ? "leftFoot"
          : "rightFoot"]]!;
        assert.ok(
          vclose(
            AutoMovieEngineQuaternion.rotateVector(foot.worldRotation, up),
            reaction,
            1e-3,
          ),
        );
        for (const part of ["heel", "toe"] as const) {
          const socket = body.surfaces.sockets[`${part}${side}`];
          const point: IAutoMovieVector3 = AutoMovieEngineKinematics
            .prepareResolveAutoMovieHumanoidSurfacePoint(socket)(shown[AutoMovieEngineBoneIndex[socket.bone]]!);
          assert.ok(
            Math.abs(point.y - ground.height(point.x, point.z)) <= AutoMovieEngineFilmTolerance.SITE,
          );
        }
      }
    }
    const time: number = duration / 8;
    const hip = (t: number): IAutoMovieVector3 => read(
      slip.offset + t,
    )[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    const late: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      hip(duration),
      hip(duration - time),
    );
    const prior: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      hip(duration - time),
      hip(duration - 2 * time),
    );
    assert.ok(
      vclose(
        AutoMovieEngineVector3.scale(
          AutoMovieEngineVector3.subtract(
            AutoMovieEngineVector3.scale(late, 3),
            prior,
          ),
          0.5 / time,
        ),
        AutoMovieEngineVector3.scale(downhill, acceleration * duration),
        AutoMovieEngineFilmTolerance.REFINEMENT,
      ),
    );
    for (const segment of [slip, next]) {
      assert.deepEqual(
        segment.motion.contacts.map(({ part, kind, start, end }) => [
          part,
          kind,
          start,
          end,
        ]),
        [
          ["leftFoot", "bear", 0, 1],
          ["rightFoot", "bear", 0, 1],
        ],
      );
      for (const { support } of segment.motion.contacts) {
        assert.ok(support.kind === "ground" && support.frame !== undefined);
        assert.ok(
          vclose(
            support.frame.position,
            plane.position,
            AutoMovieEngineFilmTolerance.REFINEMENT,
          ),
        );
        assert.ok(qclose(support.frame.rotation, plane.rotation, 1e-10));
      }
    }
    assert.ok(
      slip.motion.events.some(
        ({ name, time }): boolean => name === "slip" && time === 0,
      ),
    );
    assert.ok(next.motion.events.every(({ name }): boolean => name !== "slip"));

    const seam: IAutoMovieResolvedBones = read(next.offset);
    const window: number = extension / 8;
    for (const name of ["hips", "leftFoot", "rightFoot"] as const) {
      const index: number = AutoMovieEngineBoneIndex[name];
      const point = (t: number): IAutoMovieVector3 => read(
        next.offset + t,
      )[index]!.worldPosition;
      for (const side of [-1, 1]) {
        assert.ok(
          vclose(oneSidedRate(point, 0, side * window), expectedRate, 1e-6),
          `${name} rate on side ${side} of the seam`,
        );
      }
      for (const second of [extension, extension / 2, 0, extension / 4]) {
        const shown: IAutoMovieResolvedBone = read(next.offset + second)[index]!;
        const distance: number = acceleration * (duration * second + second ** 2 / 2);
        assert.ok(
          vclose(
            shown.worldPosition,
            AutoMovieEngineVector3.addScaled(
              seam[index]!.worldPosition,
              downhill,
              distance,
            ),
            1e-6,
          ),
          `${name} continuation at ${second} s`,
        );
        assert.ok(
          qclose(shown.worldRotation, opening[index]!.worldRotation, 1e-10),
          `${name} attitude at ${second} s`,
        );
      }
    }

    const uphillSpeed: number = acceleration * duration;
    const uphillBraking: number = AutoMovieEngineGravity.STANDARD *
      (Math.sin(angle) + friction * Math.cos(angle));
    const turnTime: number = uphillSpeed / uphillBraking;
    for (const length of [undefined, turnTime / 2]) {
      const uphill: AutoMovieMotionHumanPerformance = film(friction, plane, {
        uphill: true,
        ...(length === undefined ? {} : { length }),
      });
      const segments: readonly IAutoMovieMotionHumanSegment[] = uphill.segments(
        actor,
      );
      const predecessor = segments.find(
        ({ name }): boolean => name === "uphillEntry",
      );
      const continuation = segments.find(
        ({ name }): boolean => name === "continuation",
      );
      assert.ok(predecessor && continuation);
      assert.equal(continuation.entryTime, predecessor.end);
      const end: number = length ?? extension;
      const turn = continuation.motion.events.filter(
        ({ name }): boolean => name === "slipTurn",
      );
      assert.equal(turn.length, length === undefined ? 1 : 0);
      if (length === undefined) {
        assert.ok(Math.abs(turn[0]!.time - turnTime) < 1e-9);
        const successor = segments.find(
          ({ name }): boolean => name === "afterTurn",
        );
        assert.ok(successor);
        assert.equal(successor.entryTime, continuation.end);
        const outgoing = AutoMovieEngineVector3.scale(
          downhill,
          acceleration * (end - turnTime),
        );
        assert.ok(
          vclose(successor.context.entry.velocity.linear, outgoing, 1e-6),
        );
        for (const side of ["left", "right"] as const)
          assert.ok(vclose(successor.context.entry.feet[side].velocity, outgoing, 1e-6));
      }
      assert.deepEqual(
        continuation.motion.contacts.map(({ part, kind, start, end: to }) => [
          part,
          kind,
          start,
          to,
        ]),
        [
          ["leftFoot", "bear", 0, 1],
          ["rightFoot", "bear", 0, 1],
        ],
      );
      for (const { support } of continuation.motion.contacts) {
        assert.ok(support.kind === "ground" && support.frame !== undefined);
        assert.ok(
          vclose(
            support.frame.position,
            plane.position,
            AutoMovieEngineFilmTolerance.REFINEMENT,
          ),
        );
        assert.ok(qclose(support.frame.rotation, plane.rotation, 1e-10));
      }
      const displayed: (t: number) => IAutoMovieResolvedBones = uphill.bones(
        actor,
      );
      const start: IAutoMovieResolvedBones = displayed(continuation.offset);
      const samples: readonly number[] = length === undefined
        ? [end, turnTime / 2, turnTime + (end - turnTime) / 2, 0, turnTime]
        : [end, 0, end / 2];
      for (const name of ["hips", "leftFoot", "rightFoot"] as const) {
        const index: number = AutoMovieEngineBoneIndex[name];
        const point = (t: number): IAutoMovieVector3 => displayed(
          continuation.offset + t,
        )[index]!.worldPosition;
        const incoming: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
          expectedRate,
          -1,
        );
        for (const step of [-end / 8, end / 8])
          assert.ok(vclose(oneSidedRate(point, 0, step), incoming, 1e-6), `${name} uphill seam`);
        if (length === undefined) {
          const step: number = (end - turnTime) / 8;
          for (const side of [-1, 1])
            assert.ok(vclose(oneSidedRate(point, turnTime, side * step), { x: 0, y: 0, z: 0 }, 1e-6),
              `${name} zero rate on side ${side} of the turn`);
        }
        for (const second of samples) {
          const ascending: number = Math.min(second, turnTime);
          const descending: number = Math.max(0, second - turnTime);
          const distance: number = -uphillSpeed * ascending + uphillBraking * ascending ** 2 / 2 +
            acceleration * descending ** 2 / 2;
          const shown: IAutoMovieResolvedBone = displayed(
            continuation.offset + second,
          )[index]!;
          assert.ok(
            vclose(
              shown.worldPosition,
              AutoMovieEngineVector3.addScaled(
                start[index]!.worldPosition,
                downhill,
                distance,
              ),
              1e-6,
            ),
            `${name} turning continuation at ${second} s`,
          );
          assert.ok(
            qclose(shown.worldRotation, start[index]!.worldRotation, 1e-10),
          );
        }
      }
    }

    const across: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
    const initialGrade: number = -uphillSpeed;
    const initialAcross: number = 0.32;
    const initialSpeed: number = Math.hypot(initialGrade, initialAcross);
    const initialMotion: IAutoMovieVector3 = inPlane(initialAcross, initialGrade);
    const pull: number = AutoMovieEngineGravity.STANDARD * Math.sin(angle);
    for (const coefficient of [friction, 0]) {
      const grip: number = AutoMovieEngineGravity.STANDARD * coefficient * Math.cos(angle);
      // Reparameterize by dτ = dt/|v|. Then |v| + v_grade and
      // |v| - v_grade have exponentials with rates pull - grip and -pull - grip,
      // and the cross-slope velocity has rate -grip on that parameter.
      const plus: number = initialSpeed + initialGrade;
      const minus: number = initialSpeed - initialGrade;
      const plusRate: number = pull - grip;
      const minusRate: number = -pull - grip;
      const parameter = (tau: number) => ({
        seconds: (plus * integral(plusRate, tau) + minus * integral(minusRate, tau)) / 2,
        translation: inPlane(
          initialAcross * (plus * integral(plusRate - grip, tau) + minus * integral(minusRate - grip, tau)) / 2,
          (plus ** 2 * integral(2 * plusRate, tau) - minus ** 2 * integral(2 * minusRate, tau)) / 4,
        ),
        velocity: inPlane(
          initialAcross * Math.exp(-grip * tau),
          (plus * Math.exp(plusRate * tau) - minus * Math.exp(minusRate * tau)) / 2,
        ),
      });
      const exit = parameter(1.2);
      const tolerance: number = AutoMovieEngineFilmTolerance.REFINEMENT;
      const rateTolerance: number = tolerance / exit.seconds;
      const diagonal: AutoMovieMotionHumanPerformance = film(coefficient, plane, {
        velocity: initialMotion,
        length: exit.seconds,
        successor: true,
      });
      const acts: readonly IAutoMovieMotionHumanSegment[] = diagonal.segments(
        actor,
      );
      const predecessor = acts.find(({ name }): boolean => name === "slip");
      const continuation = acts.find(
        ({ name }): boolean => name === "continuation",
      );
      const successor = acts.find(({ name }): boolean => name === "afterTurn");
      assert.ok(predecessor && continuation && successor);
      assert.equal(continuation.entryTime, predecessor.end);
      assert.equal(successor.entryTime, continuation.end);
      assert.ok(
        continuation.motion.events.every(
          ({ name }): boolean => name !== "slipTurn" && name !== "slip",
        ),
      );
      assert.ok(AutoMovieEngineVector3.dot(exit.velocity, downhill) > 0);
      assert.ok(AutoMovieEngineVector3.dot(exit.velocity, across) > 0);
      assert.ok(
        vclose(
          continuation.context.entry.velocity.linear,
          initialMotion,
          rateTolerance,
        ),
      );
      assert.ok(
        vclose(
          successor.context.entry.velocity.linear,
          exit.velocity,
          rateTolerance,
        ),
      );
      assert.deepEqual(
        continuation.motion.contacts.map(({ part, kind, start, end }) => [
          part,
          kind,
          start,
          end,
        ]),
        [
          ["leftFoot", "bear", 0, 1],
          ["rightFoot", "bear", 0, 1],
        ],
      );
      for (const { support } of continuation.motion.contacts) {
        assert.ok(support.kind === "ground" && support.frame !== undefined);
        assert.ok(vclose(support.frame.position, plane.position, tolerance));
        assert.ok(qclose(support.frame.rotation, plane.rotation, 1e-10));
      }
      for (const side of ["left", "right"] as const) {
        assert.ok(
          vclose(
            continuation.context.entry.feet[side].velocity,
            initialMotion,
            rateTolerance,
          ),
        );
        assert.ok(
          vclose(
            successor.context.entry.feet[side].velocity,
            exit.velocity,
            rateTolerance,
          ),
        );
      }

      const displayed: (t: number) => IAutoMovieResolvedBones = diagonal.bones(
        actor,
      );
      const before: IAutoMovieResolvedBones = displayed(continuation.offset);
      for (const bone of ["hips", "leftFoot", "rightFoot"] as const) {
        const index: number = AutoMovieEngineBoneIndex[bone];
        const place = (t: number): IAutoMovieVector3 => displayed(
          continuation.offset + t,
        )[index]!.worldPosition;
        for (const step of [-0.001, 0.001])
          assert.ok(vclose(oneSidedRate(place, 0, step), initialMotion, rateTolerance), `${bone} transverse seam`);
      }
      for (const tau of [1.2, 0.18, 0.84, 0, 0.52, 1.04]) {
        const { seconds, translation } = parameter(tau);
        const shown: IAutoMovieResolvedBones = displayed(
          continuation.offset + seconds,
        );
        for (const name of ["hips", "leftFoot", "rightFoot"] as const) {
          const index: number = AutoMovieEngineBoneIndex[name];
          assert.ok(
            vclose(
              shown[index]!.worldPosition,
              AutoMovieEngineVector3.add(
                before[index]!.worldPosition,
                translation,
              ),
              tolerance,
            ),
            `${name} at ${seconds} s`,
          );
          assert.ok(
            qclose(
              shown[index]!.worldRotation,
              before[index]!.worldRotation,
              1e-10,
            ),
          );
        }
        for (const side of ["Left", "Right"] as const) {
          const foot = shown[AutoMovieEngineBoneIndex[side === "Left"
            ? "leftFoot"
            : "rightFoot"]]!;
          assert.ok(
            vclose(
              AutoMovieEngineQuaternion.rotateVector(foot.worldRotation, up),
              reaction,
              tolerance,
            ),
          );
          for (const part of ["heel", "toe"] as const) {
            const socket = body.surfaces.sockets[`${part}${side}`];
            const index: number = AutoMovieEngineBoneIndex[socket.bone];
            const point = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
              socket,
            );
            const gap: number = AutoMovieEngineVector3.dot(
              AutoMovieEngineVector3.subtract(
                point(shown[index]!),
                plane.position,
              ),
              reaction,
            );
            const originalGap: number = AutoMovieEngineVector3.dot(
              AutoMovieEngineVector3.subtract(
                point(before[index]!),
                plane.position,
              ),
              reaction,
            );
            assert.ok(
              gap >= -AutoMovieEngineFilmTolerance.RIGID && gap <= AutoMovieEngineFilmTolerance.SITE,
            );
            assert.ok(
              Math.abs(gap - originalGap) <= 1e-8,
              `${part}${side} stays on the plane`,
            );
          }
        }
      }
    }

    for (const [coefficient, surface, kind, axis] of [
      [0.6, plane, "affordance", "friction"],
      [
        friction,
        { ...plane, position: { ...plane.position, y: -0.04 } },
        "base",
        "slip",
      ],
    ] as const) {
      const refusal = film(coefficient, surface).errors[0];
      assert.equal(refusal?.kind, kind);
      assert.equal(refusal?.axis, axis);
    }
    for (const [continuation, kind, axis, reason] of [
      [{ afterReady: true }, "base", "slip", /both soles bearing/],
      [
        { plane: { ...plane, position: { ...plane.position, y: -0.04 } } },
        "affordance",
        "ground",
        /same fixed bearing plane/,
      ],
      [
        {
          velocity: initialMotion,
          plane: {
            ...plane,
            rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
              -degrees - 1,
            ),
          },
        },
        "affordance",
        "ground",
        /same fixed bearing plane/,
      ],
      [{ gap: 0.02 }, "parameter", "end", /must meet/],
      [{ length: 0.001 }, "parameter", "end", /pose-rate window/],
      [
        { velocity: { x: 0, y: 0, z: 0 } },
        "base",
        "velocity",
        /resolvable tangential speed/,
      ],
      [
        { velocity: initialMotion, missingRightBear: true },
        "base",
        "slip",
        /both soles bearing/,
      ],
    ] as const) {
      const refusal = film(friction, plane, continuation).errors[0];
      assert.ok(refusal);
      assert.equal(refusal.kind, kind);
      assert.equal(refusal.axis, axis);
      assert.match(refusal.reason, reason);
    }

    function inPlane(cross: number, grade: number): IAutoMovieVector3 {
      return AutoMovieEngineVector3.addScaled(
        AutoMovieEngineVector3.scale(downhill, grade),
        across,
        cross,
      );
    }

    function integral(exponent: number, tau: number): number {
      return Math.expm1(exponent * tau) / exponent;
    }

    function oneSidedRate(
      point: (t: number) => IAutoMovieVector3,
      time: number,
      step: number,
    ): IAutoMovieVector3 {
      const start: IAutoMovieVector3 = point(time);
      const near: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        point(time + step),
        start,
      );
      const far: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        point(time + 2 * step),
        start,
      );
      return AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.subtract(
          AutoMovieEngineVector3.scale(near, 4),
          far,
        ),
        1 / (2 * step),
      );
    }

    function film(
      coefficient: number,
      surface: IAutoMovieRigidTransform,
      continuation?: IContinuation,
    ): AutoMovieMotionHumanPerformance {
      const ready: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject(actor)
          .play({
            name: "ready", params: {},
            template: (context) => {
              const walk = requireMotionValue(AutoMovieMotionHumanStep.prepareLocomote(context, {
                mode: "walk", speed: 0.85, path: [{ x: 0, y: 0, z: 1.5 }], ground,
              }));
              const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "walk" | "settle"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, { phases: [
                { name: "walk", length: walk.end, fixed: true },
                { name: "settle", length: 0.3, fixed: true },
              ] }));
              return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
                phases, base: requireMotionValue(walk.place({ phases, start: "start", end: "settle" })), parts: [],
              }));
            },
          });
      const first: AutoMovieMotionHumanChain = continuation?.afterReady === true
        ? ready
        : ready.play({
            anchor: "firstSlip", name: continuation?.uphill === true ? "uphillEntry" : "slip", params: {},
            template: (context) => {
              const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "slide"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
                phases: [{ name: "slide", length: duration, fixed: true }],
              }));
              const uphill: boolean = continuation?.uphill === true;
              if (uphill || continuation?.velocity !== undefined)
                return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
                  phases,
                  base: {
                    ...AutoMovieMotionHumanBase.entered(context, { phases }),
                    contacts: (["leftFoot", "rightFoot"] as const)
                      .filter((part): boolean => part === "leftFoot" || continuation?.missingRightBear !== true)
                      .map((part): IAutoMovieMotionHumanPreparedContact => ({
                      kind: "bear", part, support: { kind: "ground", frame: surface }, start: 0, end: 1,
                    })),
                  },
                  parts: [translatingRoot(context, phases,
                    continuation?.velocity ?? AutoMovieEngineVector3.scale(expectedRate, -1))],
                }));
              return AutoMovieMotionHumanAuthoring.prepareResult(context, {
                phases,
                base: AutoMovieMotionHumanStep.slip(context, { phases, plane: surface, friction: coefficient }),
                parts: [],
              });
            },
          });
      const chain: AutoMovieMotionHumanChain = continuation === undefined
        ? first
        : first.play({
            name: "continuation",
            params: {},
            template: (context) =>
              continueSlip(
                context,
                continuation.length ?? extension,
                continuation.plane ?? plane,
                coefficient,
              ),
          });
      const finished: AutoMovieMotionHumanChain = continuation?.successor === true ||
        (continuation?.uphill === true && continuation.length === undefined)
        ? chain.play({
            name: "afterTurn", params: {},
            template: (context) => continueSlip(context, extension, plane, coefficient),
          })
        : chain;
      return new AutoMovieMotionHumanPerformance({
        seed: "placed-foothold-slip",
        performers: [{ subject: actor, body, at: { x: 0, y: 0, z: 0 }, yaw: 0,
          proficiency: { type: "level", level: "trained" } }],
        composition: continuation?.gap === undefined ? finished.node : finished.sync({
          of: "firstSlip", event: "slip", offset: duration + continuation.gap,
        }).node,
      });
    }

    function continueSlip(
      context: IAutoMovieMotionHumanActionContext,
      length: number,
      surface: IAutoMovieRigidTransform,
      coefficient: number,
    ): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "continue"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "continue", length, fixed: true }],
      }));
      return AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanStep.slip(context, {
          phases,
          plane: surface,
          friction: coefficient,
          entry: "sliding",
        }),
        parts: [],
      });
    }

    function translatingRoot(
      context: IAutoMovieMotionHumanActionContext,
      phases: IAutoMovieMotionHumanPhases<"slide" | "start" | "end">,
      velocity: IAutoMovieVector3,
    ): IAutoMovieMotionHumanPreparedPart {
      const { translation, rotation } = context.entry.pose.root!;
      return requireMotionValue(AutoMovieMotionHumanPose.root(context, {
        phases,
        frame: "world",
        keys: [
          { time: "start", root: { position: translation, rotation } },
          {
            time: "end",
            root: {
              position: AutoMovieEngineVector3.addScaled(
                translation,
                velocity,
                duration / 2,
              ),
              rotation,
            },
            velocity,
          },
        ],
      }));
    }
  });
});

/**
 * Pin the public dock command's timing and both soles in their material frames.
 *
 * Scenarios:
 *
 * 1. Enter a co-moving dock at film second 3. The carrier template names
 *    its four cues. The same command accepts other names and either lead.
 * 2. The level deck is attached to a rolled prop that rises and slides away
 *    on its own after trailing touchdown. The root changes carriers without
 *    a pose jump, and both soles keep their deck marks on reverse seeks.
 * 3. Each swing keys a 65 mm lift along the deck rectangle's normal.
 *    Preparation reads each moving frame at its keys and each certified
 *    stationary frame once. A missing rectangle refuses on the destination axis.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios give the placed clock, the split support and the adjacent geometry refusal.
 * @evidence contracts/development/testing.md#behavioral-verification The public command is composed and sampled on the stored body. The public template is checked for its cue names, decisive instant and cuts.
 * @evidence contracts/development/testing.md#independent-expectations Staged stance geometry and analytic carrier translation determine the sole marks. The fixed swing shares, midpoint lift and dock frames determine the read schedule and trajectory keys.
 */
describe("carrier prepared dock transfer", () => {
  test("Pin the public dock command's timing and both soles in their material frames", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing = motionActionContext(body, {});
    const offset: number = 3;
    const contact: number = 1.64;
    const settledTime: number = 2 - 1e-6;
    const aboutX = AutoMovieEngineQuaternion.prepareAxisAngle({
      x: 1,
      y: 0,
      z: 0,
    });
    const sole = {
      left: place(body.surfaces.sockets.soleLeft),
      right: place(body.surfaces.sockets.soleRight),
    };
    const sides: readonly AutoMovieHumanSide[] = ["left", "right"];
    const entryPose: IAutoMoviePose = standing.entry.pose;
    const oldMarks: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
      left: sole.left(entryPose),
      right: sole.right(entryPose),
    };
    const sourceEdge: number =
      Math.max(
        place(body.surfaces.sockets.toeLeft)(entryPose).z,
        place(body.surfaces.sockets.toeRight)(entryPose).z,
      ) + 0.008;
    const heelInset: number =
      Math.max(
        oldMarks.left.z - place(body.surfaces.sockets.heelLeft)(entryPose).z,
        oldMarks.right.z - place(body.surfaces.sockets.heelRight)(entryPose).z,
      ) + 0.018;
    const deckEdge: number = sourceEdge + 0.015;
    const landing: number = deckEdge + heelInset;

    /** Move both surfaces together through touchdown, then move just the deck. */
    function prop(
      subject: string,
      z: number,
      rising: boolean,
    ): IAutoMovieMotionHumanProp {
      const rotation = aboutX(rising ? 30 : 0);
      function frame(film: number): IAutoMovieRigidTransform {
        const time: number = film - offset;
        const departure: number = rising ? Math.max(0, time - contact) ** 2 : 0;
        return {
          position: {
            x: 0.16 * time + 0.2 * departure,
            y: 0.4 * departure,
            z,
          },
          rotation,
        };
      }
      return {
        subject,
        frame: frame(offset),
        motion: frame,
        points: {},
        affordances: [
          {
            id: "top",
            kind: "surface",
            frame: {
              ...AutoMovieEngineTransform.identity(),
              rotation: AutoMovieEngineQuaternion.inverse(rotation),
            },
            extent: null,
            width: 0.8,
            depth: 0.8,
          },
        ],
      };
    }

    const platform: IAutoMovieMotionHumanProp = prop(
      "platform",
      sourceEdge - 0.4,
      false,
    );
    const deck: IAutoMovieMotionHumanProp = prop("deck", deckEdge + 0.4, true);
    const params: IAutoMovieMotionHumanSupportTransfer = {
      from: { prop: "platform", surface: "top" },
      to: { prop: "deck", surface: "top" },
      docking: "co-moving",
      landing: { x: 0, z: landing - deck.frame.position.z },
      lead: "left",
      duration: 2,
    };
    const supports: IAutoMovieMotionHumanEntryState["supports"] = sides.map(
      (side) => ({
        part: `${side}Foot`,
        kind: "plant",
        support: { kind: "prop", subject: "platform" },
      }),
    );
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSupportTransfer> =
      motionActionContext(body, params, {
        offset,
        pose: standing.entry.pose,
        posture: standing.entry.posture,
        props: [platform, deck],
        supports,
      });
    const template: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanCarrier.supportTransfer(context));
    assert.deepEqual({
        cues: template.events.map(({ name }) => name),
        decisive: template.decisive,
        cuts: [
          template.interrupts.stand?.[0]?.window.start,
          template.interrupts.walk?.[0]?.window.start,
        ],
      }, {
        cues: ["leadToeOff", "leadContact", "trailToeOff", "trailContact"],
        decisive: "trailContact",
        cuts: ["trailContact", "trailContact"],
      }, "the carrier template keeps the four cues and cuts after trailing touchdown");

    const reads: Record<string, number[]> = { platform: [], deck: [] };
    const cues = {
      leadToeOff: "liftLead",
      leadContact: "plantLead",
      trailToeOff: "liftTrail",
      trailContact: "plantTrail",
    } as const;
    const otherLead: IAutoMovieMotionHumanStep.IDock<
      (typeof cues)[keyof typeof cues]
    > = { ...params, lead: "right", cues };
    const { phases, base }: IAutoMovieMotionHumanStep.IPreparedDock<(typeof cues)[keyof typeof cues]> = requireMotionValue(AutoMovieMotionHumanStep.dock(
      withFrameReads(false),
      otherLead,
    ));
    const motion: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts: [],
        decisive: cues.trailContact,
      }));
    assert.deepEqual(motion.inputs.map(({ target }) => target), [
        { type: "root", entity: "platform" },
        { type: "root", entity: "deck" },
      ], "two independent carrier inputs");
    assert.deepEqual([motion.decisive, motion.ends?.kind], ["plantTrail", "standing"], "the trailing touchdown is decisive");
    assert.ok(nclose(motion.end, 2, 1e-9), "the authored duration is two seconds");
    assert.deepEqual(motion.contacts.map(({ part, support }) => [part, support]), [
        ["leftFoot", { kind: "prop", subject: "platform" }],
        ["leftFoot", { kind: "prop", subject: "deck" }],
        ["rightFoot", { kind: "prop", subject: "platform" }],
        ["rightFoot", { kind: "prop", subject: "deck" }],
      ], "each foot transfers from platform to deck");
    const windows = [
      [0, 0.55],
      [0.82, 1],
      [0, 0.18],
      [0.44, 1],
    ] as const;
    assert.ok(motion.contacts.every(({ start, end }, index: number): boolean =>
        nclose(start, windows[index]![0], 1e-9) &&
        nclose(end, windows[index]![1], 1e-9),
      ), "plant windows open and close with the landings");
    const times = [0.36, 0.88, 1.1, contact] as const;
    assert.deepEqual(motion.events.map(({ name }) => name), ["liftLead", "plantLead", "liftTrail", "plantTrail"], "the four contact cues are ordered");
    assert.ok(motion.events.every(({ time }, index: number): boolean =>
        nclose(time, times[index]!, 1e-9),
      ), "cues fall at the authored seconds");
    const dockReads: readonly number[] = [
      0,
      contact,
      0.36,
      0.62,
      0.88,
      1.1,
      1.37,
    ];
    for (const samples of Object.values(reads))
      assert.ok(samples.length === dockReads.length &&
          samples.every((sample, index) => nclose(sample, offset + dockReads[index]!, 1e-9)), "each moving carrier is read once per authored key on the film clock");

    const roots = base.tracks.filter((track) => track.type === "root");
    assert.ok(roots.length === 2 &&
        roots[0]!.input === base.inputs[0]!.name &&
        roots[1]!.input === base.inputs[1]!.name &&
        nclose(roots[0]!.end, contact, 1e-9) &&
        nclose(roots[1]!.start, contact, 1e-9), "the two live root tracks join at trailing contact");
    const swings: readonly IAutoMovieMotionHumanPreparedLimb[] = base.tracks
      .filter((track) => track.type === "limb")
      .filter((track) => track.input === base.inputs[1]!.name);
    assert.ok(swings.length === 2 &&
        swings.every(({ position }) => {
          const { coefficients, degree, times: keys, width } = position;
          const stride: number = degree + 1;
          const span: number = keys[2]! - keys[1]!;
          function lift(coordinate: number): number {
            const next: number = (width + coordinate) * stride;
            const launch: number = coefficients[coordinate * stride]!;
            const apex: number = coefficients[next]!;
            const arrival: number = coefficients
              .slice(next, next + stride)
              .reduceRight((value, coefficient) => value * span + coefficient, 0);
            return apex - (launch + arrival) / 2;
          }
          return vclose(
            AutoMovieEngineQuaternion.rotateVector(deck.frame.rotation, {
              x: lift(0),
              y: lift(1),
              z: lift(2),
            }),
            { x: 0, y: 0.065, z: 0 },
            1e-9,
          );
        }), "each ankle midpoint lifts 65 mm along the deck's normal");

    for (const samples of Object.values(reads)) samples.length = 0;
    const stationary: IAutoMovieMotionHumanStep.IPreparedDock<(typeof cues)[keyof typeof cues]> = requireMotionValue(AutoMovieMotionHumanStep.dock(withFrameReads(true), {
      ...params,
      docking: "stationary",
      cues,
    }));
    assert.ok(nclose(stationary.base.contacts[0]!.end, 0.18, 1e-9) &&
        nclose(stationary.base.contacts[2]!.end, 0.55, 1e-9) &&
        Object.values(reads).every((samples) => samples.length === 1 && nclose(samples[0]!, offset, 1e-9)), "the left lead uses the early window and stationary carriers are read once");

    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const inputs: readonly ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>[] =
      motion.inputs.map((input: typeof motion.inputs[number]): ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample> =>
        AutoMovieMotionHumanFrame.prepareSample(context, input),
      );
    const stance: IAutoMovieMotionHumanEntryState["feet"] = standing.entry.feet;
    const centre: IAutoMovieVector3 = {
      x: (stance.left.ankle.x + stance.right.ankle.x) / 2,
      y: 0,
      z: (stance.left.ankle.z + stance.right.ankle.z) / 2,
    };
    function pose(time: number): IAutoMoviePose {
      return display(
        read(
          time,
          inputs.map((sample: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample =>
            requireMotionValue(sample(time))),
          undefined,
          context.entry.posture,
        ),
      );
    }
    function expected(
      side: AutoMovieHumanSide,
      time: number,
      landed: boolean,
    ): IAutoMovieVector3 {
      if (!landed) return { ...oldMarks[side], x: oldMarks[side].x + 0.16 * time };
      const departure: number = Math.max(0, time - contact) ** 2;
      return {
        x: 0.16 * time + 0.2 * departure + stance[side].ankle.x - centre.x,
        y: 0.4 * departure,
        z: landing + stance[side].ankle.z - centre.z,
      };
    }
    for (const time of [
      0,
      0.25,
      0.88,
      1,
      contact,
      settledTime,
      1.82,
      1,
      contact,
      0.25,
    ]) {
      const shown: IAutoMoviePose = pose(time);
      for (const side of sides) {
        const landed: boolean = time >= (side === "right" ? 0.88 : contact);
        assert.ok(vclose(
            sole[side](shown),
            expected(side, time, landed),
            AutoMovieEngineFilmTolerance.SLIP,
          ), `${side} sole follows its bearing surface at ${time} s`);
      }
    }
    assert.ok(sole.right(pose(0.62)).y > 0.04 && sole.left(pose(1.37)).y > 0.04, "each swing lifts its sole over the level gap");

    const readSourceEnd = AutoMovieMotionHumanEvaluator.prepareRead(body, {
      ...motion,
      end: contact,
      tracks: motion.tracks.filter(
        (track) => track.type === "root" && track.input === base.inputs[0]!.name,
      ),
    });
    const departing = display(
      readSourceEnd(
        contact,
        inputs.map((sample: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample =>
          requireMotionValue(sample(contact))),
        ["root"],
        context.entry.posture,
      ),
    ).root!;
    const arriving = pose(contact).root!;
    assert.ok(vclose(departing.translation, arriving.translation, 1e-9) &&
        qclose(departing.rotation, arriving.rotation, 1e-12), "the source endpoint and destination opening give the same world root pose");
    const arrived: IAutoMovieVector3 = arriving.translation;
    const settled = pose(settledTime).root!;
    const elapsed: number = settledTime - contact;
    assert.ok(vclose(
        settled.translation,
        {
          x: arrived.x + 0.16 * elapsed + 0.2 * elapsed ** 2,
          y: arrived.y + 0.4 * elapsed ** 2,
          z: arrived.z,
        },
        AutoMovieEngineFilmTolerance.SLIP,
      ) && qclose(settled.rotation, arriving.rotation, 1e-12), "the root follows the deck after trailing touchdown");

    const missing: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanStep.dock(context, {
          ...otherLead,
          to: { ...params.to, surface: "missing" },
        }),
    );
    assert.deepEqual([missing.kind, missing.axis], ["base", "to"], "missing rigid geometry produces a typed refusal");

    /** Record the preparation reads of each independently named carrier. */
    function withFrameReads(rests: boolean): IAutoMovieMotionHumanActionContext {
      return {
        ...context,
        prop(subject: string): IAutoMovieMotionHumanPropReader {
          const reader: IAutoMovieMotionHumanPropReader = context.prop(subject);
          return {
            ...reader,
            restsThrough: (film: number): boolean => rests && film <= offset + contact,
            frame(film: number): IAutoMovieRigidTransform {
              reads[subject]!.push(film);
              return rests ? reader.prop.frame : reader.frame(film);
            },
          };
        },
      };
    }

    /** Locate one body socket directly from the displayed skeleton. */
    function place(
      socket: IAutoMovieHumanoidSurfaces.IFrame,
    ): (pose: IAutoMoviePose) => IAutoMovieVector3 {
      const demand = body.poseResolution.prepareBones([socket.bone]);
      const index: number = AutoMovieEngineBoneIndex[socket.bone];
      const point: ReturnType<
        typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint
      > = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
        socket,
      );
      return (pose: IAutoMoviePose): IAutoMovieVector3 => point(
        demand.map(pose)[index]!,
      );
    }
  });
});
