import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanTrace,
  IAutoMovieMotionHumanTraceCircle,
  IAutoMovieMotionHumanTracePolyline,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanTrace,
} from "../index";
import {
  prepareFrameRead,
} from "../internal/hand-placement/human-hand/prepareFrameRead";
import { ZERO } from "../internal/reference-frames/ZERO";
import {
  resolve as humanSkillResolve,
} from "../internal/striking-timing/human-skill/resolve";
import {
  stream as humanSkillStream,
} from "../internal/striking-timing/human-skill/stream";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import {
  humanTracePathTime,
} from "../internal/trace-timing/humanTracePathTime";


function traceRefusal(result: IAutoMovieResult<unknown, IAutoMovieMotionError, null>): IAutoMovieMotionError | null {
  if (result.success) return null;
  assert.equal(result.value, null);
  return readMotionFinding(result);
}
/**
 * `AutoMovieMotionHumanTrace.along` holds a hand surface on its path at every
 * second of its window: the path's first point at the window's opening, its
 * last at the close, and a point on the straight segment between them on the
 * way, in a world frame; it refuses a window shorter than the path's
 * time-optimal timing, a repeated point, a point beyond the arm and an effector
 * that is not a hand surface. `start` is the path's first point in its frame.
 *
 * Scenarios, on a standing performer facing +Z and a two-point path 0.2 m long
 * across the body at chest height ahead of the right shoulder:
 *
 * 1. Over a 1 s window the part writes the right arm alone, from the window's
 *    opening to its close, and reports the two rate-limit defaults and the
 *    surface tolerance.
 * 2. The displayed right index fingertip lies on the first point at the opening,
 *    on the last point moved by the pass's reported size (`trace.amplitude`,
 *    about the first point) just before release, and on that segment at the
 *    middle. Samples throughout the window stay on the finite segment and
 *    advance in cumulative metres. The closing instant displays the
 *    underlying posture.
 * 3. `start` is an offset of the frame at the first point, and `length` at
 *    0.05 m/s is the 0.2 m path's 4 s, a window `along` admits.
 * 4. A 10 ms window is refused on `end`, with a positive least window.
 * 5. A repeated point is refused on `path.points[1]`.
 * 6. A point 3 m away, over a window long enough to travel to it, is refused
 *    on `reach`.
 * 7. A pace of zero is refused by `length` on `speed`.
 * 8. A foot effector is refused on `effector`.
 * 9. A three-point stroke starting a quarter second into the action passes
 *    its points at their authored beats. The middle beat is five eighths
 *    of the window, at a fifth of the chord's length.
 * 10. Authored beats refuse a missing ratio and a final segment that cannot
 *     fit the hand's rate limits in its allotted time.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the channel, the endpoints, the straight segment and each refusal axis.
 * @evidence contracts/development/testing.md#behavioral-verification Evaluates the trace in the composed motion and reads the fingertip from the displayed pose, including both sides of the release boundary. Calls each refusal path.
 * @evidence contracts/development/testing.md#independent-expectations The dot product along the scaled endpoint chord gives cumulative metres. A straight, forward stroke keeps those metres nondecreasing and the point within the finite chord. Three metres exceeds any adult arm. The keyed clock is a quarter second plus five eighths of one second, and the reported size scales the authored offsets from the first point.
 */
describe("trace along", () => {
  test("`AutoMovieMotionHumanTrace.along` holds a hand surface on its path at every second of its window: the path's first point at the window's opening, its last at the close, and a point on the straight segment between them on the way, in a world frame; it refuses a window shorter than the path's time-optimal timing, a repeated point, a point beyond the arm and an effector that is not a hand surface", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: IAutoMovieMotionHumanPhases<string> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(
      context,
      {
        phases: [
          { name: "trace", length: 1, fixed: true },
          { name: "after", length: 0.5, still: true },
        ],
      },
    ));
    const origin: IAutoMovieVector3 = {
      x: -0.15,
      y: 0.75 * body.measure.stature,
      z: 0.35,
    };
    const frame: IAutoMovieMotionFrameTarget = {
      type: "world",
      transform: { position: origin, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    };
    const first: IAutoMovieVector3 = { x: 0.1, y: 0, z: 0 };
    const last: IAutoMovieVector3 = { x: -0.1, y: 0, z: 0 };
    const path: IAutoMovieMotionHumanTracePolyline = {
      type: "polyline",
      points: [first, last],
    };
    function along(
      props: Partial<IAutoMovieMotionHumanTrace.IAlong<string>>,
    ): ReturnType<typeof AutoMovieMotionHumanTrace.along> {
      return AutoMovieMotionHumanTrace.along(context, {
        phases,
        effector: { type: "hand", side: "right", surface: "indexTip" },
        path,
        frame,
        start: "trace",
        end: "after",
        ...props,
      });
    }
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(along({}));
    assert.ok(part.tracks.length === 1 && part.tracks[0]!.type === "limb" && part.tracks[0]!.limb === "rightArm" &&
        part.tracks[0]!.start === phases.time("trace") && part.tracks[0]!.end === phases.time("after") &&
        part.defaults.map((use) => use.key).join() === "trace.velocity,trace.acceleration,contact.touch", "one track drives the right arm over the trace and reports the rate limits");
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const hand = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "indexTip",
    );
    function preparePose(
      clock: IAutoMovieMotionHumanPhases<string>,
      trace: IAutoMovieMotionHumanPreparedPart,
    ): (time: number) => IAutoMoviePose {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases: clock,
        base: preparedMotion.part(),
        parts: [trace],
      }));
      const inputs = motion.inputs.map(({ target }) =>
        AutoMovieMotionHumanFrame.prepareSample(context, { target }),
      );
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return (time: number): IAutoMoviePose =>
        display(
          read(
            time,
            inputs.map((input: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample => requireMotionValue(input(time))),
            undefined,
            context.entry.posture,
          ),
        );
    }
    function prepareTip(
      clock: IAutoMovieMotionHumanPhases<string>,
      trace: IAutoMovieMotionHumanPreparedPart,
    ): (time: number) => IAutoMovieVector3 {
      const pose = preparePose(clock, trace);
      return (time: number): IAutoMovieVector3 => hand(pose(time)).point;
    }
    const tip: (time: number) => IAutoMovieVector3 = prepareTip(phases, part);
    // The frame is unturned, so a point of it is its origin plus the point.
    function world(local: IAutoMovieVector3): IAutoMovieVector3 {
      return AutoMovieEngineVector3.add(origin, local);
    }
    const middle: IAutoMovieVector3 = tip(
      (phases.time("trace") + phases.time("after")) / 2,
    );
    // The pass is drawn at its reported size about the first point.
    const size: number = part.variations!.find(
      (u) => u.key === "trace.amplitude",
    )!.value;
    const a: IAutoMovieVector3 = world(first);
    const b: IAutoMovieVector3 = world(
      AutoMovieEngineVector3.add(
        first,
        AutoMovieEngineVector3.scale(
          AutoMovieEngineVector3.subtract(last, first),
          size,
        ),
      ),
    );
    const run: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(b, a);
    const distance: number = AutoMovieEngineVector3.length(run);
    const direction: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      run,
      1 / distance,
    );
    const progress = (point: IAutoMovieVector3): number =>
      AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(point, a),
        direction,
      );
    const middleDistance: number = progress(middle);
    // The stroke releases the hand at the closing second.
    const lastSecond: number = phases.time("after") * (1 - Number.EPSILON);
    const opened: IAutoMovieVector3 = tip(phases.time("trace"));
    const finished: IAutoMovieVector3 = tip(lastSecond);
    assert.ok(vclose(opened, a) &&
        vclose(finished, b) &&
        middleDistance > 0 &&
        middleDistance < distance &&
        vclose(middle, AutoMovieEngineVector3.addScaled(a, direction, middleDistance)), `the displayed fingertip starts and finishes on the segment (endpoint errors ${(AutoMovieEngineVector3.distance(opened, a) * 1000).toFixed(4)} and ${(AutoMovieEngineVector3.distance(finished, b) * 1000).toFixed(4)} mm)`);
    const from: number = phases.time("trace");
    let furthest: number = 0;
    let backward: number = 0;
    let outside: number = 0;
    for (let i: number = 0; i <= 200; ++i) {
      const point: IAutoMovieVector3 = tip(
        from + ((lastSecond - from) * i) / 200,
      );
      const along: number = progress(point);
      backward = Math.max(backward, furthest - along);
      furthest = Math.max(furthest, along);
      const nearest: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
        a,
        direction,
        Math.min(distance, Math.max(0, along)),
      );
      outside = Math.max(outside, AutoMovieEngineVector3.distance(point, nearest));
    }
    assert.ok(outside <= 1e-6 && backward <= 1e-6, `the displayed tip advances along the finite chord (worst miss ${(outside * 1000).toFixed(4)} mm, backward ${(backward * 1000).toFixed(4)} mm)`);
    assert.ok(vclose(tip(phases.time("after")), hand(context.entry.pose).point), "the arm is released at exactly the closing instant");

    const start: IAutoMovieMotionFrameTarget = requireMotionValue(AutoMovieMotionHumanTrace.start(
      context,
      {
        path,
        frame,
      },
    ));
    assert.ok(start.type === "offset" && start.of === frame && vclose(start.transform.position, first), "start is the first point in the frame");
    // 0.2 m at 0.05 m/s is 4 s, longer than the path's time-optimal timing.
    const sized: number = requireMotionValue(AutoMovieMotionHumanTrace.length(context, {
      path,
      frame,
      speed: 0.05,
    }));
    assert.ok(nclose(sized, 4), "length is the path over the speed");
    assert.ok(refused(() =>
        along({
          phases: requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [
              { name: "trace", length: sized, fixed: true },
              { name: "after", length: 0.5, still: true },
            ],
          })),
        }),
      ) === undefined, "a window of that length is admitted");

    function refused(make: () => IAutoMovieResult<unknown, IAutoMovieMotionError, null>): string | undefined {
      const refusal: IAutoMovieMotionError | null = traceRefusal(make());
      return refusal === null ? undefined : `${refusal.kind}:${refusal.axis}`;
    }
    const short: IAutoMovieMotionHumanPhases<string> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(
      context,
      {
        phases: [
          { name: "trace", length: 0.01, fixed: true },
          { name: "after", length: 0.5, still: true },
        ],
      },
    ));
    assert.deepEqual(refused(() => along({ phases: short })), "parameter:end", "a 10 ms window");
    assert.deepEqual(refused(() =>
        along({ path: { type: "polyline", points: [first, first, last] } }),
      ), "parameter:path.points[1]", "a repeated point");
    // A window long enough for the 3 m segment, so only the reach refuses.
    const long: IAutoMovieMotionHumanPhases<string> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(
      context,
      {
        phases: [
          { name: "trace", length: 5, fixed: true },
          { name: "after", length: 0.5, still: true },
        ],
      },
    ));
    assert.deepEqual(refused(() =>
        along({
          phases: long,
          path: { type: "polyline", points: [first, { x: 0, y: 0, z: 3 }] },
        }),
      ), "reach:path.points[1]", "a point beyond the arm");
    assert.deepEqual(refused(() =>
        AutoMovieMotionHumanTrace.length(context, { path, frame, speed: 0 }),
      ), "parameter:speed", "a pace that is not positive");
    assert.deepEqual(refused(() => along({ effector: { type: "foot", side: "right" } })), "parameter:effector", "a foot");

    const keyedPhases: IAutoMovieMotionHumanPhases<string> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "before", length: 0.25, fixed: true },
          { name: "trace", length: 1, fixed: true },
          { name: "after", length: 0.5, still: true },
        ],
      }));
    const via: IAutoMovieVector3 = { x: 0.06, y: 0, z: 0 };
    const keyedPath: IAutoMovieMotionHumanTracePolyline = {
      type: "polyline",
      points: [first, via, last],
    };
    const keyed: IAutoMovieMotionHumanPreparedPart = requireMotionValue(along({
      phases: keyedPhases,
      path: keyedPath,
      ratios: [0, 0.625, 1],
    }));
    const keyedTip: (time: number) => IAutoMovieVector3 = prepareTip(
      keyedPhases,
      keyed,
    );
    const keyedSize: number = keyed.variations!.find(
      (use) => use.key === "trace.amplitude",
    )!.value;
    const keyedPoint = (x: number): IAutoMovieVector3 =>
      world({ x: first.x + keyedSize * (x - first.x), y: 0, z: 0 });
    assert.ok(vclose(keyedTip(0.25), world(first)) &&
        vclose(keyedTip(0.875), keyedPoint(via.x)) &&
        vclose(keyedTip(1.25 * (1 - Number.EPSILON)), keyedPoint(last.x)) &&
        vclose(keyedTip(1.25), hand(context.entry.pose).point), "the displayed material point reaches each authored beat on the action clock");
    const bones = body.poseResolution.prepareBones([
      "rightUpperArm",
      "rightLowerArm",
      "rightHand",
    ]);
    const reference: IAutoMoviePose = preparePose(keyedPhases, keyed)(0.875);
    const baselineElbow: IAutoMovieVector3 =
      bones.map(reference)[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition;
    const pole: IAutoMovieVector3 = AutoMovieEngineVector3.add(baselineElbow, {
      x: -0.012,
      y: 0,
      z: 0.018,
    });
    const poleStart: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      hand(reference).point,
      origin,
    );
    const poleBeat: IAutoMovieVector3 = AutoMovieEngineVector3.add(poleStart, {
      x: -0.006,
      y: 0,
      z: 0,
    });
    const poleEnd: IAutoMovieVector3 = AutoMovieEngineVector3.add(poleStart, {
      x: -0.012,
      y: 0,
      z: 0,
    });
    const poleTrace: IAutoMovieMotionHumanPreparedPart = requireMotionValue(along({
      phases: keyedPhases,
      path: { type: "polyline", points: [poleStart, poleBeat, poleEnd] },
      ratios: [0, 0.625, 1],
      elbow: {
        type: "pole",
        target: {
          type: "world",
          transform: { position: pole, rotation: { x: 0, y: 0, z: 0, w: 1 } },
        },
      },
    }));
    const polePose = preparePose(keyedPhases, poleTrace);
    const poleSize: number = poleTrace.variations!.find(
      (use) => use.key === "trace.amplitude",
    )!.value;
    const poleMiddle: IAutoMovieVector3 = world(
      AutoMovieEngineVector3.prepareLerp(poleStart, poleBeat)(poleSize),
    );
    let poleMiss: number = 0;
    let wrongSide: boolean = false;
    let surfaceMiss: number = 0;
    for (let index: number = 0; index < 100; ++index) {
      const pose: IAutoMoviePose = polePose(0.25 + index / 100);
      const frames = bones.map(pose);
      const shoulder = frames[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
      const elbow = frames[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition;
      const wrist = frames[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
      const line = AutoMovieEngineVector3.subtract(wrist, shoulder);
      const toward = AutoMovieEngineVector3.subtract(pole, shoulder);
      const bent = AutoMovieEngineVector3.subtract(elbow, shoulder);
      const normal = AutoMovieEngineVector3.normalize(
        AutoMovieEngineVector3.cross(line, toward),
      );
      poleMiss = Math.max(poleMiss, Math.abs(AutoMovieEngineVector3.dot(normal, bent)));
      wrongSide ||= AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.cross(line, toward),
        AutoMovieEngineVector3.cross(line, bent),
      ) <= 0;
      const point: IAutoMovieVector3 = hand(pose).point;
      surfaceMiss = Math.max(surfaceMiss, Math.hypot(point.y - poleMiddle.y, point.z - poleMiddle.z));
    }
    assert.ok(vclose(hand(polePose(0.875)).point, poleMiddle) &&
        surfaceMiss <= 1e-6 &&
        poleMiss <= AutoMovieEngineFilmTolerance.REFINEMENT &&
        !wrongSide, `the displayed tip and directed elbow plane share the stroke (tip miss ${surfaceMiss} m, pole miss ${poleMiss} m)`);

    assert.deepEqual(refused(() => along({ path: keyedPath, ratios: [0, 1] })), "parameter:ratios", "a missing beat");
    assert.deepEqual(refused(() => along({ path: keyedPath, ratios: [0, 0.99, 1] })), "parameter:end", "a beat leaving only ten milliseconds for the last 16 centimetres");
  });
});

/**
 * `AutoMovieMotionHumanTrace.along` draws each pass at its own size
 * (`trace.amplitude`): a novice's two passes differ, a seed replays, the size
 * stays within its truncated scatter, a window with no room above the path's
 * time-optimal timing draws it at size 1, and a path near the arm's limit is
 * refused alike for every seed.
 *
 * Scenarios, on a standing performer facing +Z and a level path in the
 * horizontal plane through the right shoulder:
 *
 * 1. Under one seed, a novice's two passes (two instances of the action)
 *    differ in size, and the same instance gives the same size again.
 * 2. Over 12 seeds every novice size lies within 1 ± 0.1 · 2 (√0.5 + √0.5),
 *    the truncated envelope of its two draws, and not every size is 1.
 * 3. A window exactly as long as the path's time-optimal timing (the least
 *    window a 10 ms window's refusal names) draws every seed at size 1.
 * 4. Reuse the admitted opening and place the far endpoint so the straight
 *    path reaches the arm's span at a size of 1.2: inside the elite's largest
 *    size (1 + 0.05 · 2.83) for every
 *    seed, beyond the novice's (1 + 0.1 · 2.83), so the novice is refused on
 *    `reach` at `path.points[1]` for every seed and the elite never.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the per-pass draw, replay, the envelope, the window shrink and the envelope-judged reach.
 * @evidence contracts/development/testing.md#behavioral-verification Builds the part through performers' contexts at two skills, seeds and instances, and prepares it on the entry posture to read the reach refusal.
 * @evidence contracts/development/testing.md#independent-expectations The envelope is the cited scatter times two truncated spreads combined by the even style share; the borderline path's far end is placed from the arm's span the refusal states and the shoulder read from the entry posture, so its reach at each size is a sum of distances along one line.
 */
describe("trace amplitude", () => {
  /** The seeds the size and the refusal are read over. */
  const SEEDS: readonly string[] = Array.from(
    { length: 12 },
    (_: unknown, i: number): string => `seed-${i}`,
  );

  test("`AutoMovieMotionHumanTrace.along` draws each pass at its own size (`trace.amplitude`): a novice's two passes differ, a seed replays, the size stays within its truncated scatter, a window with no room above the path's time-optimal timing draws it at size 1, and a path near the arm's limit is refused alike for every seed", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = (
      level: "novice" | "elite",
      seed: string = "unit",
      instance: number = 1,
    ): IAutoMovieMotionHumanActionContext => {
      const base = motionActionContext(body, {}, { seed, subject: "a" });
      const skill = humanSkillResolve({ type: "level", level }, seed);
      return {
        ...base,
        skill,
        random: (channel: string) =>
          humanSkillStream(skill, "a", "trace", instance, channel),
      };
    };
    const window = (seconds: number): IAutoMovieMotionHumanPhases<string> =>
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context("novice"), {
        phases: [
          { name: "trace", length: seconds, fixed: true },
          { name: "after", length: 0.5, still: true },
        ],
      }));
    const shoulder = body.poseResolution.prepareBones(["rightUpperArm"])
      .map(context("novice").entry.pose)[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const frame: IAutoMovieMotionFrameTarget = {
      type: "world",
      transform: { position: shoulder, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    };
    const along = (
      ctx: IAutoMovieMotionHumanActionContext,
      points: IAutoMovieVector3[],
      phases: IAutoMovieMotionHumanPhases<string> = window(1),
    ): ReturnType<typeof AutoMovieMotionHumanTrace.along> =>
      AutoMovieMotionHumanTrace.along(ctx, {
        phases,
        effector: { type: "hand", side: "right", surface: "palm" },
        path: { type: "polyline", points } satisfies IAutoMovieMotionHumanTracePolyline,
        frame,
        start: "trace",
        end: "after",
      });
    const size = (part: IAutoMovieMotionHumanPreparedPart): number =>
      part.variations!.find((u) => u.key === "trace.amplitude")!.value;
    function refusal(make: () => IAutoMovieResult<unknown, IAutoMovieMotionError, null>): IAutoMovieMotionError | undefined {
      return traceRefusal(make()) ?? undefined;
    }

    const near: IAutoMovieVector3[] = [
      { x: 0, y: 0, z: 0.2 },
      { x: -0.15, y: 0, z: 0.3 },
    ];
    assert.ok(size(requireMotionValue(along(context("novice", "s", 1), near))) !== size(requireMotionValue(along(context("novice", "s", 2), near))) &&
        size(requireMotionValue(along(context("novice", "s", 1), near))) === size(requireMotionValue(along(context("novice", "s", 1), near))), "a novice's two passes differ in size, and a pass replays");

    const sizes: number[] = SEEDS.map((seed: string): number =>
      size(requireMotionValue(along(context("novice", seed), near))),
    );
    const envelope: number = 0.1 * 2 * (Math.sqrt(0.5) + Math.sqrt(0.5));
    assert.ok(sizes.every((s: number): boolean => Math.abs(s - 1) <= envelope + 1e-12) &&
        sizes.some((s: number): boolean => s !== 1), "every novice size lies within the truncated envelope, and the sizes vary");

    // The bound a refusal states, from its feasible range.
    const bound = (
      refused: IAutoMovieMotionError | undefined,
      end: "minimum" | "maximum",
    ): number => {
      const feasible = refused?.feasible;
      return feasible?.kind === "range" ? (feasible[end] ?? 0) : 0;
    };
    const least: number = bound(
      refusal(() => along(context("novice"), near, window(0.01))),
      "minimum",
    );
    assert.ok(SEEDS.every(
        (seed: string): boolean => size(requireMotionValue(along(context("novice", seed), near, window(least)))) === 1,
      ), "a window with no room above the time-optimal timing draws size 1");

    const opening: IAutoMovieVector3 = near[0]!;
    const span: number = bound(
      refusal(() =>
        // A window long enough for the 3 m segment, so only the reach refuses.
        along(
          context("elite"),
          [
            opening,
            { x: 0, y: 0, z: 3 },
          ],
          window(5),
        ),
      ),
      "maximum",
    );
    const border: IAutoMovieVector3[] = [
      opening,
      { ...opening, z: opening.z + (span - opening.z) / 1.2 },
    ];
    function findings(level: "novice" | "elite"): (IAutoMovieMotionError | undefined)[] {
      return SEEDS.map((seed: string): IAutoMovieMotionError | undefined =>
        refusal((): ReturnType<typeof along> => along(context(level, seed), border)));
    }
    function verdicts(results: readonly (IAutoMovieMotionError | undefined)[]): (string | undefined)[] {
      return results.map((finding: IAutoMovieMotionError | undefined): string | undefined =>
        finding === undefined ? undefined : `${finding.kind}:${finding.axis}`);
    }
    const novice: (IAutoMovieMotionError | undefined)[] = findings("novice");
    const elite: (IAutoMovieMotionError | undefined)[] = findings("elite");
    assert.deepEqual(verdicts(novice), SEEDS.map((): string => "reach:path.points[1]"), "a borderline path is refused for the novice at every seed");
    assert.deepEqual(verdicts(elite), SEEDS.map((): undefined => undefined),
      `and admitted for the elite at every seed${elite.flatMap((finding: IAutoMovieMotionError | undefined, i: number): string[] =>
        finding === undefined ? [] : [`\n${SEEDS[i]}: ${finding.reason}`],
      ).join("")}`);
  });
});

/**
 * A circle traced by `AutoMovieMotionHumanTrace.along` (a stir) stays on its
 * rim and closes where it began, and starting `near` it begins at the rim's
 * point nearest the performer.
 *
 * Scenarios, on a standing performer at the origin facing +Z and a 6 cm circle
 * in a level frame 0.4 m ahead at waist height:
 *
 * 1. `start` with `near` lies on the rim at the point nearest the performer:
 *    toward the entry root's horizontal direction from the centre, even in a
 *    turned world frame.
 * 2. Over a 2 s window, the palm's goal at eleven evenly spaced seconds lies
 *    within 1.2 % of the drawn radius from the drawn rim (the radius times the
 *    pass's reported size, the sagitta of a 24-point circle), in the frame's
 *    plane.
 * 3. It ends where it began.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the near start, the rim, the plane and the closure.
 * @evidence contracts/development/testing.md#behavioral-verification Builds the part over a circle path, writes its primitive across the window and reads the palm goal's point.
 * @evidence contracts/development/testing.md#independent-expectations The nearest rim point to the performer is the circle's centre plus the radius along the horizontal line to the performer's root; a curve through 24 rim points strays from the rim by at most the chord's sagitta, r(1 - cos(pi/24)), about 0.86 % of r.
 */
describe("trace circle", () => {
  test("A circle traced by `AutoMovieMotionHumanTrace.along` (a stir) stays on its rim and closes where it began, and starting `near` it begins at the rim's point nearest the performer", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: IAutoMovieMotionHumanPhases<string> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(
      context,
      {
        phases: [
          { name: "stir", length: 2, fixed: true },
          { name: "after", length: 0.5, still: true },
        ],
      },
    ));
    const centre: IAutoMovieVector3 = {
      x: -0.15,
      y: 0.55 * body.measure.stature,
      z: 0.4,
    };
    const frame: IAutoMovieMotionFrameTarget = {
      type: "world",
      transform: { position: centre, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    };
    const radius: number = 0.06;
    const path: IAutoMovieMotionHumanTraceCircle = { type: "circle", radius };
    const start: IAutoMovieMotionFrameTarget = requireMotionValue(AutoMovieMotionHumanTrace.start(
      context,
      {
        path,
        frame,
      },
    ));
    // The rim point nearest the performer, in the level frame: toward the
    // entry root's horizontal direction from the centre.
    const root: IAutoMovieVector3 = context.entry.posture.root;
    const toward: number = Math.atan2(root.z - centre.z, root.x - centre.x);
    assert.ok(start.type === "offset" &&
        vclose(start.transform.position, {
          x: radius * Math.cos(toward),
          y: 0,
          z: radius * Math.sin(toward),
        }), "a near circle starts at the rim point nearest the performer");
    const turned: IAutoMovieMotionFrameTarget = requireMotionValue(AutoMovieMotionHumanTrace.start(
      context,
      {
        path,
        frame: {
          type: "world",
          transform: {
            position: { x: root.x, y: centre.y, z: root.z - 0.4 },
            rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
              90,
            ),
          },
        },
      },
    ));
    assert.ok(turned.type === "offset" &&
        vclose(turned.transform.position, { x: -radius, y: 0, z: 0 }), "the near point in a quarter-turned frame lies along its local -X");

    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanTrace.along(
      context,
      {
        phases,
        effector: { type: "hand", side: "right", surface: "palm" },
        path,
        frame,
        start: "stir",
        end: "after",
      },
    ));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: preparedMotion.part(),
      parts: [part],
    }));
    const inputs = motion.inputs.map(({ target }) =>
      AutoMovieMotionHumanFrame.prepareSample(context, { target }),
    );
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const hand = prepareFrameRead(body, "right", "palm", "relaxed");
    const demand = body.poseResolution.prepareBones(hand.requiredBones());
    function palm(time: number): IAutoMovieVector3 {
      const pose = display(
        read(
          time,
          inputs.map((input: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample => requireMotionValue(input(time))),
          undefined,
          context.entry.posture,
        ),
      );
      return hand.read(demand.map(pose)).point;
    }
    const from: number = phases.time("stir");
    const to: number = phases.time("after");
    // The circle's last point is read just before the track releases the hand.
    const lastSecond: number = to * (1 - Number.EPSILON);
    // The pass is drawn at its reported size about the circle's centre.
    const rim: number =
      radius * part.variations!.find((u) => u.key === "trace.amplitude")!.value;
    let worst: number = 0;
    let plane: number = 0;
    for (let k: number = 0; k <= 10; ++k) {
      const p: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        palm(k === 10 ? lastSecond : from + ((to - from) * k) / 10),
        centre,
      );
      worst = Math.max(worst, Math.abs(Math.hypot(p.x, p.z) - rim));
      plane = Math.max(plane, Math.abs(p.y));
    }
    assert.ok(worst <= 0.012 * rim && nclose(plane, 0), "the palm stays on the drawn rim within the 24-point sagitta, in the frame's plane");
    assert.ok(vclose(palm(from), palm(lastSecond)), "the circle closes where it began");
  });
});

/**
 * A path with a pen lift rests at every pen transition, so each pen-down
 * stretch stays on its surface and the lift never carries the hand through
 * it; the surface stretches are the timing's pieces whose points all lie on
 * the surface.
 *
 * Scenarios, on a standing performer facing +Z and a level frame ahead of the
 * right shoulder at chest height, with two pen-down strokes 4 cm long either
 * side of a 6 mm lift:
 *
 * 1. Over a 1 s window, the displayed index fingertip never falls below the
 *    surface by more than the `contact.touch` micrometre at the 401 sampled
 *    instants through the end of the stroke. The two pen-down spans stay
 *    seated, including both sides of their joins to the lift.
 * 2. The timed path has two surface stretches, the first from the start and
 *    the last to the end, with the lift between them; the path's height is
 *    exactly 0 at every sampled second inside them and positive somewhere
 *    between them.
 * 3. A path with no lift is one surface stretch over its whole timing.
 * 4. The same path traced on a desk's top as a slab contact opens two `bear`
 *    windows of no load: the first from the window's opening to the first
 *    stretch's end, the second from the last stretch's start to the window's
 *    close, each stretch's seconds stretched uniformly over the window.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the surface bound, the stretches and the unlifted path.
 * @evidence contracts/development/testing.md#behavioral-verification Evaluates the composed trace and reads the displayed fingertip across the window. Checks the timed stretches, the displayed pen transitions and the desk's two contact windows.
 * @evidence contracts/development/testing.md#independent-expectations A curve through points of no height between rests has no height, so a pen-down stretch reads exactly 0; the surface is the frame's XZ plane, so the fingertip's height is its offset from the frame's origin along +Y.
 */
describe("trace surface", () => {
  /** A pen-down stroke, a lift of 6 mm over its middle, and a pen-down stroke. */
  const LIFTED: IAutoMovieVector3[] = [
    { x: 0.08, y: 0, z: 0 },
    { x: 0.04, y: 0, z: 0 },
    { x: 0, y: 0.006, z: 0 },
    { x: -0.04, y: 0, z: 0 },
    { x: -0.08, y: 0, z: 0 },
  ];

  /** The hand's rate limits the path is timed under (the defaults' values). */
  const LIMIT = { velocity: 1.5, acceleration: 16.1 } as const;

  test("A path with a pen lift rests at every pen transition, so each pen-down stretch stays on its surface and the lift never carries the hand through it; the surface stretches are the timing's pieces whose points all lie on the surface", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: IAutoMovieMotionHumanPhases<string> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(
      context,
      {
        phases: [
          { name: "write", length: 1, fixed: true },
          { name: "after", length: 0.5, still: true },
        ],
      },
    ));
    const origin: IAutoMovieVector3 = {
      x: -0.15,
      y: 0.75 * body.measure.stature,
      z: 0.35,
    };
    const frame: IAutoMovieMotionFrameTarget = {
      type: "world",
      transform: { position: origin, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    };
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanTrace.along(context, {
      phases,
      effector: { type: "hand", side: "right", surface: "indexTip" },
      path: { type: "polyline", points: LIFTED },
      frame,
      start: "write",
      end: "after",
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: preparedMotion.part(),
      parts: [part],
    }));
    const inputs = motion.inputs.map(({ target }) =>
      AutoMovieMotionHumanFrame.prepareSample(context, { target }),
    );
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const hand = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "indexTip",
    );
    function tip(time: number): IAutoMovieVector3 {
      const pose = display(
        read(
          time,
          inputs.map((input: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample => requireMotionValue(input(time))),
          undefined,
          context.entry.posture,
        ),
      );
      return hand(pose).point;
    }
    const from: number = phases.time("write");
    const to: number = phases.time("after");
    // At the closing instant the trace no longer drives the fingertip.
    const lastSecond: number = to * (1 - Number.EPSILON);
    const timed = humanTracePathTime(LIFTED, LIMIT, 1e-6);
    const [first, last] = timed.surfaces;
    const actionTime = (seconds: number): number => from + (to - from) * (seconds / timed.end);
    const liftsAt: number = actionTime(first!.end);
    const landsAt: number = actionTime(last!.start);
    let lowest: number = Infinity;
    let seated: number = 0;
    let peak: number = 0;
    for (let k: number = 0; k <= 400; ++k) {
      const time: number = k === 400
        ? lastSecond
        : from + ((to - from) * k) / 400;
      const height: number = tip(time).y - origin.y;
      lowest = Math.min(lowest, height);
      if (time <= liftsAt || time >= landsAt) seated = Math.max(seated, Math.abs(height));
      else peak = Math.max(peak, height);
    }
    assert.ok(lowest >= -1e-6, `a lifted path never dips below the surface: lowest ${(lowest * 1000).toFixed(4)} mm`);

    const joins: number[] = [liftsAt, landsAt].flatMap((time: number): number[] =>
      [time - 1e-6, time, time + 1e-6],
    );
    for (const time of joins) seated = Math.max(seated, Math.abs(tip(time).y - origin.y));
    assert.ok(seated <= 1e-6, `both pen-down spans and their joins stay seated (worst gap ${(seated * 1000).toFixed(4)} mm)`);
    assert.ok(peak >= 0.006 - 1e-4, "the displayed lift reaches its 6 mm waypoint");

    const inside = (seconds: number): boolean =>
      timed.surfaces.some((s) => s.start <= seconds && seconds <= s.end);
    let flat: boolean = true;
    let lifted: number = 0;
    for (let k: number = 0; k <= 400; ++k) {
      const seconds: number = (timed.end * k) / 400;
      const y: number = timed.at(seconds).y;
      if (inside(seconds)) flat &&= y === 0;
      else lifted = Math.max(lifted, y);
    }
    assert.ok(timed.surfaces.length === 2 &&
        first!.start === 0 &&
        last!.end === timed.end &&
        first!.end < last!.start &&
        flat &&
        lifted > 0, "two surface stretches at the ends, flat inside, the lift between them");

    const level = humanTracePathTime(
      LIFTED.map((p) => ({ ...p, y: 0 })),
      LIMIT,
      1e-6,
    );
    assert.ok(level.surfaces.length === 1 &&
        level.surfaces[0]!.start === 0 &&
        level.surfaces[0]!.end === level.end, "a path with no lift is one surface stretch");

    // The same path on a desk's top, held as a slab: one window per stretch.
    const desk: IAutoMovieMotionHumanProp = {
      subject: "desk",
      frame: { position: origin, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      points: {},
    };
    const base: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [desk] },
    );
    const onDesk: IAutoMovieMotionHumanActionContext = {
      ...base,
      prop: (name: string): IAutoMovieMotionHumanPropReader => ({
        ...base.prop(name),
        prepareSite: () => (): ReturnType<ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>> =>
          ({ success: true, value: desk.frame }),
      }),
    };
    const windows: readonly IAutoMovieMotionHumanPreparedContact[] =
      requireMotionValue(AutoMovieMotionHumanTrace.along(onDesk, {
        phases,
        effector: { type: "hand", side: "right", surface: "indexTip" },
        path: { type: "polyline", points: LIFTED },
        frame: { type: "site", entity: "desk", site: "top" },
        contact: { type: "slab", normal: { x: 0, y: 1, z: 0 } },
        start: "write",
        end: "after",
      })).contacts;
    const share = (seconds: number): number =>
      actionTime(seconds) / phases.end;
    assert.ok(windows.length === 2 &&
        windows.every((w) => w.kind === "bear" && w.load === 0) &&
        windows[0]!.start === from / phases.end &&
        nclose(windows[0]!.end, share(first!.end)) &&
        nclose(windows[1]!.start, share(last!.start)) &&
        windows[1]!.end === to / phases.end, "the contact windows are exactly the surface stretches");
  });
});

/**
 * A touchscreen swipe makes a continuous index-pad contact across a rigid
 * surface in the screen's own frame.
 *
 * Scenarios:
 * 1. The displayed index pad crosses an 8 cm segment from right to left on
 *    a turned screen, facing its glass with the authored endpoints and timing.
 * 2. A single unloaded right-hand contact names the screen's prop and covers
 *    precisely the stroke window, leaving the subsequent release outside it.
 * 3. A 10 ms window refuses the stroke at the closing phase and reports a
 *    positive lower duration bound.
 * 4. A share beyond the outer edge, coincident shares and an absent screen
 *    are refused on their own axes. An out-of-reach screen cannot publish
 *    a contact window.
 *
 */
describe("trace swipe", () => {
  test("A touchscreen swipe makes a continuous index-pad contact across a rigid surface in the screen's own frame", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const screen: IAutoMovieRigidTransform = {
      position: { x: -0.15, y: 0.75 * body.measure.stature, z: 0.35 },
      rotation: {
        x: 0,
        y: Math.sin(Math.PI / 12),
        z: 0,
        w: Math.cos(Math.PI / 12),
      },
    };
    const tablet: IAutoMovieMotionHumanProp = {
      subject: "tablet",
      fixed: true,
      frame: {
        position: screen.position,
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      points: {},
      affordances: [
        {
          id: "glass",
          kind: "surface",
          frame: {
            translation: { x: 0, y: 0, z: 0 },
            rotation: screen.rotation,
            scale: { x: 1, y: 1, z: 1 },
          },
          extent: null,
          width: 0.18,
          depth: 0.12,
        },
      ],
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [tablet] },
    );
    const frame: AutoMovieMotionHumanTrace.ISwipe<string>["screen"] = {
      type: "site",
      entity: tablet.subject,
      site: "glass",
    };
    const first: IAutoMovieVector3 = { x: 0.04, y: 0, z: 0 };
    const last: IAutoMovieVector3 = { x: -0.04, y: 0, z: 0 };
    function phasesAt(length: number): IAutoMovieMotionHumanPhases<string> {
      return requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "approach", length: 0.2, fixed: true },
          { name: "swipe", length, fixed: true },
          { name: "release", length: 0.3, fixed: true },
          { name: "withdrawn", length: 0, event: false },
        ],
      }));
    }
    const phases: IAutoMovieMotionHumanPhases<string> = phasesAt(0.4);
    const request: AutoMovieMotionHumanTrace.ISwipe<string> = {
      phases,
      at: ["swipe", "release"],
      side: "right",
      screen: frame,
      from: first.x / 0.18,
      to: last.x / 0.18,
    };
    const motion: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [requireMotionValue(AutoMovieMotionHumanTrace.swipe(context, request))],
      }));
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const hand: ReturnType<typeof AutoMovieMotionHumanHandFrame.prepareOfPose> =
      AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "indexPad");
    const local: (point: IAutoMovieVector3) => IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.prepareLocalPoint(screen);
    function shown(time: number): IAutoMovieMotionHumanHand.IFrame {
      return hand(display(read(time, [], undefined, context.entry.posture)));
    }
    const opening: number = phases.time("swipe");
    const closing: number = phases.time("release");
    // The release owns its first instant. Read the end of the stroke just inside it.
    const lastOwned: number = opening + (closing - opening) * (1 - 1e-6);
    const spacing: number = (lastOwned - opening) / 32;
    const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
    const frames: IAutoMovieMotionHumanHand.IFrame[] = Array.from(
      { length: 33 },
      (_, index: number): IAutoMovieMotionHumanHand.IFrame =>
        shown(opening + index * spacing),
    );
    const states: IAutoMovieVector3[] = frames.map(({ point }) => local(point));
    const fromGap: number = AutoMovieEngineVector3.distance(states[0]!, first);
    const toGap: number = AutoMovieEngineVector3.distance(states[32]!, last);
    const screenInward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      screen.rotation,
      { x: 0, y: -1, z: 0 },
    );
    const minFacing: number = Math.cos(
      (AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI) / 180,
    );
    assert.ok(fromGap <= tolerance && toGap <= tolerance, `the index pad meets both endpoints (gaps ${(fromGap * 1000).toFixed(2)} and ${(toGap * 1000).toFixed(2)} mm)`);
    assert.ok(frames.every(({ normal }) =>
        AutoMovieEngineVector3.dot(normal, screenInward) >= minFacing,
      ), "the displayed index pad faces the glass through the swipe");
    assert.ok(states.some(({ x }: IAutoMovieVector3): boolean => Math.abs(x) <= tolerance) &&
        states.every(
          ({ x, y, z }: IAutoMovieVector3): boolean =>
            y >= -AutoMovieEngineFilmTolerance.RIGID &&
            y <= tolerance &&
            Math.abs(z) <= tolerance &&
            x >= last.x - tolerance &&
            x <= first.x + tolerance,
        ), "the pad sweeps through the middle and stays on the finite glass");
    assert.ok(states.every((point: IAutoMovieVector3, index: number): boolean => {
        const u: number = (index * spacing) / (closing - opening);
        const share: number = u ** 3 * (10 - 15 * u + 6 * u ** 2);
        const expected: IAutoMovieVector3 = {
          x: first.x + share * (last.x - first.x),
          y: 0,
          z: 0,
        };
        return AutoMovieEngineVector3.distance(point, expected) <= tolerance;
      }), "the displayed pad follows the rest-to-rest stroke at every sampled second");
    const released: IAutoMovieVector3 = shown(closing).point;
    assert.ok(AutoMovieEngineVector3.distance(released, hand(context.entry.pose).point) <=
        AutoMovieEngineFilmTolerance.REFINEMENT, "the contact track is inactive at the closing instant");
    const contacts: readonly IAutoMovieMotionHumanPreparedContact[] =
      motion.contacts.filter(
        (window: IAutoMovieMotionHumanPreparedContact): boolean =>
          window.part === "rightHand",
      );
    const contact: IAutoMovieMotionHumanPreparedContact | undefined = contacts[0];
    assert.ok(contacts.length === 1 &&
        contact?.kind === "bear" &&
        contact.region === "indexPadRight" &&
        contact.support.kind === "prop" &&
        contact.support.subject === tablet.subject &&
        contact.load === 0 &&
        contact.start === opening / motion.end &&
        contact.end === closing / motion.end, "one unloaded right-hand contact covers just the sweep");
    const panel: IAutoMovieRigidTransform = {
      ...screen,
      rotation: AutoMovieEngineQuaternion.multiply(
        screen.rotation,
        AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(-75),
      ),
    };
    const panelContext = motionActionContext(
      body,
      {},
      {
        props: [
          {
            ...tablet,
            affordances: tablet.affordances!.map((site) => ({
              ...site,
              frame: { ...site.frame, rotation: panel.rotation },
            })),
          },
        ],
      },
    );
    const transport: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(panelContext, {
        phases,
        base: AutoMovieMotionHumanBase.entered(panelContext, { phases }),
        parts: [
          requireMotionValue(AutoMovieMotionHumanTrace.swipe(panelContext, {
            ...request,
            travel: ["approach", "withdrawn"],
          })),
        ],
      }));
    const readTransport = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      transport,
    );
    const panelLocal = AutoMovieEngineRigidTransform.prepareLocalPoint(panel);
    function carried(time: number): IAutoMovieVector3 {
      const posture = readTransport(
        time,
        [],
        undefined,
        panelContext.entry.posture,
      );
      return panelLocal(hand(display(posture)).point);
    }
    const rest: IAutoMovieVector3 = panelLocal(
      hand(panelContext.entry.pose).point,
    );
    const edge: number = 1e-4;
    assert.ok(rest.y > 0, "the travel fixture starts in front of the panel");
    assert.deepEqual(transport.contacts, motion.contacts, "transport leaves the contact unchanged");
    assert.ok(AutoMovieEngineVector3.distance(carried(opening - edge), first) <= tolerance &&
        AutoMovieEngineVector3.distance(carried(closing + edge), last) <= tolerance, "the approach and withdrawal join the displayed contact without a jump");
    assert.ok(AutoMovieEngineVector3.distance(carried(0), rest) <= tolerance &&
        AutoMovieEngineVector3.distance(carried(phases.end - edge), rest) <= tolerance, "the hand starts and returns to its displayed rest");
    assert.ok(Array.from({ length: 33 }, (_, i) => i / 32).every((u) =>
        carried(u * opening).y >= -AutoMovieEngineFilmTolerance.RIGID &&
        carried(closing + u * (phases.end - closing - edge)).y >= -AutoMovieEngineFilmTolerance.RIGID,
      ), "both free spans stay on the visible side of the glass");
    function refuse(
      change: Partial<AutoMovieMotionHumanTrace.ISwipe<string>>,
    ): IAutoMovieMotionError | null {
      return traceRefusal(AutoMovieMotionHumanTrace.swipe(context, { ...request, ...change }));
    }
    const refusal: IAutoMovieMotionError | null = refuse({
      phases: phasesAt(0.01),
    });
    assert.ok(refusal?.kind === "parameter" &&
        refusal.axis === "end" &&
        refusal.feasible?.kind === "range" &&
        (refusal.feasible.minimum ?? 0) > 0.01 &&
        refusal.feasible.unit === "s", "a window shorter than the admissible stroke refuses at its closing phase");
    assert.ok(refuse({ from: 0.51 })?.axis === "from", "a share beyond the glass is refused");
    assert.ok(refuse({ to: request.from })?.axis === "swipe distance", "a zero-length swipe is refused");
    assert.ok(refuse({ travel: ["swipe", "withdrawn"] })?.axis === "travel", "the approach must start before contact");
    const behind = refuse({ travel: ["approach", "withdrawn"] });
    assert.ok(local(hand(context.entry.pose).point).y < 0 &&
        behind?.kind === "reach" && behind.axis === "travel", "a hand behind the horizontal glass cannot approach through it");
    assert.ok(refuse({ screen: { ...frame, site: "missing" } })?.axis === "screen", "a missing screen affordance is refused");
    const distant: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [
          {
            ...tablet,
            frame: { ...tablet.frame, position: { ...screen.position, z: 10 } },
          },
        ],
      },
    );
    const missed: ReturnType<typeof AutoMovieMotionHumanTrace.swipe> = AutoMovieMotionHumanTrace.swipe(distant, request);
    const unreachable: IAutoMovieMotionError | null = traceRefusal(missed);
    assert.ok(unreachable?.kind === "reach" && unreachable.axis === "screen", "an unreachable glass refuses to publish contact");
    assert.equal(unreachable.source?.domain, "motion");
    const partial: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(distant, {
      phases,
      base: preparedMotion.part(),
      parts: [missed],
      decisive: "swipe",
    });
    assert.equal(readMotionFinding(partial), unreachable);
    assert.ok(partial.value !== null);
    assert.deepEqual(partial.value.contacts, []);
    assert.deepEqual(partial.value.events, []);
    assert.equal(partial.value.decisive, undefined);
    const outside: ReturnType<typeof AutoMovieMotionHumanTrace.swipe> = AutoMovieMotionHumanTrace.swipe(context, { ...request, from: -0.51, to: 0.51 });
    assert.ok(!outside.success);
    assert.equal(outside.value, null);
    assert.deepEqual(outside.errors.map(({ path }: IAutoMovieMotionError): string => path), ["from", "to"]);
  });
});

/**
 * An unequal two-segment course consumes time in proportion to distance.
 *
 * Scenarios:
 * 1. The displayed material tip reaches the corner after a quarter second
 *    and follows both segments at 0.06 m/s.
 * 2. A repeated time displays the same wrist after a backward read.
 * 3. Zero speed, an overlong stroke, a missing site, an unheld prop and
 *    guidance by the traced prop's own frame refuse.
 * 4. Three strain-guided wrist keys on the entry posture share one placed
 *    trunk. They still fit separately and follow the same material path.
 */
describe("trace tool", () => {
  const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

  async function pace(): Promise<void> {
    const { context, phases, origin, wristToTool }: ITraceFixture =
      await traceFixture();
    const path = {
      type: "polyline",
      points: [ZERO, { x: 0.015, y: 0, z: 0 }, { x: 0.015, y: 0, z: 0.03 }],
    } as const;
    const request = {
      phases,
      start: "stroke",
      effector: { type: "held", prop: "tool", site: "tip" },
      frame: {
        type: "world",
        transform: { position: origin, rotation: IDENTITY },
      },
      path,
      speed: 0.06,
    } as const;
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanTrace.tool(
      context,
      request,
    ));
    const display: (time: number) => IAutoMovieRigidTransform =
      prepareTraceDisplay(context, phases, part);
    const start: number = phases.time("stroke");
    const course: readonly (readonly [number, number, number])[] = [
      [0, 0, 0],
      [0.125, 0.0075, 0],
      [0.25, 0.015, 0],
      [0.5, 0.015, 0.015],
      [0.749, 0.015, 0.02994],
    ];
    for (const [elapsed, x, z] of course) {
      const actual: IAutoMovieVector3 = toolPoint(
        display(start + elapsed),
        wristToTool,
        TIP,
      );
      const expected: IAutoMovieVector3 = AutoMovieEngineVector3.add(origin, {
        x,
        y: 0,
        z,
      });
      assert.ok(AutoMovieEngineVector3.distance(actual, expected) <= AutoMovieEngineFilmTolerance.REFINEMENT, `the material tip follows the distance clock at ${elapsed} s`);
    }
    const midway: IAutoMovieRigidTransform = display(start + 0.125);
    display(start);
    const replay: IAutoMovieRigidTransform = display(start + 0.125);
    assert.ok(vclose(midway.position, replay.position) &&
        qclose(midway.rotation, replay.rotation), "the same second replays after a backward read");

    let trunkPlacements: number = 0;
    let wristFits: number = 0;
    const { body }: IAutoMovieMotionHumanActionContext = context;
    const counted: IAutoMovieMotionHumanActionContext = {
      ...context,
      body: {
        ...body,
        poseResolution: {
          ...body.poseResolution,
          resolveMap(pose: IAutoMoviePose): IAutoMovieResolvedBones {
            ++trunkPlacements;
            return body.poseResolution.resolveMap(pose);
          },
        },
      },
      work(event): void {
        if (
          event.kind === "fit" &&
          event.command === "AutoMovieMotionHumanTrace.tool" &&
          event.operation === "fitHumanLimb"
        )
          ++wristFits;
      },
    };
    const strain: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanTrace.tool(counted, {
        ...request,
        elbow: { type: "strain" },
      }));
    assert.deepEqual(trunkPlacements, 1, "the strain keys share the placed trunk");
    assert.deepEqual(wristFits, path.points.length, "each wrist key is still fitted");
    const strainDisplay: ReturnType<typeof prepareTraceDisplay> =
      prepareTraceDisplay(counted, phases, strain);
    for (const [elapsed, x, z] of [...course].reverse()) {
      const actual: IAutoMovieVector3 = toolPoint(
        strainDisplay(start + elapsed),
        wristToTool,
        TIP,
      );
      const expected: IAutoMovieVector3 = AutoMovieEngineVector3.add(origin, {
        x,
        y: 0,
        z,
      });
      assert.ok(AutoMovieEngineVector3.distance(actual, expected) <= AutoMovieEngineFilmTolerance.REFINEMENT, `the strain-guided material tip follows the path at ${elapsed} s`);
    }
    assert.deepEqual(trunkPlacements, 1, "backward reads use the prepared strain keys");
    assert.deepEqual(wristFits, path.points.length, "backward reads add no wrist key fit");

    function refuse(speed: number): IAutoMovieMotionError | null {
      return traceRefusal(AutoMovieMotionHumanTrace.tool(context, { ...request, speed }));
    }
    assert.deepEqual(refuse(0)?.axis, "speed", "a nonpositive speed is refused");
    assert.deepEqual(refuse(0.01)?.axis, "end", "a stroke longer than the action is refused");
    assert.deepEqual(traceRefusal(AutoMovieMotionHumanTrace.tool(context, {
          ...request,
          effector: { ...request.effector, site: "missing" },
        }))?.axis, "effector.site", "a site the tool lacks is refused");
    assert.deepEqual(traceRefusal(AutoMovieMotionHumanTrace.tool(
          { ...context, entry: { ...context.entry, holds: {} } },
          request,
        ))?.axis, "effector.prop", "a tool the performer does not hold is refused");
    assert.deepEqual(traceRefusal(AutoMovieMotionHumanTrace.tool(context, {
          ...request,
          frame: { type: "root", entity: "tool" },
        }))?.axis, "frame", "the traced tool cannot provide the course frame");
  }

  /**
   * A finite bow hair segment slides through a sounding point on a moving string.
   *
   * Scenarios:
   * 1. Unequal travel distances take equal authored beat intervals with a pole.
   * 2. The displayed finite hair segment stays within 2 mm of the moving string.
   * 3. Equal consecutive beat ratios refuse.
   */
  async function bowContact(): Promise<void> {
    const { context, phases, origin, wristToTool, elbow }: ITraceFixture =
      await traceFixture();
    const start: number = phases.time("stroke");
    const end: number = phases.time("settle");
    const string: IAutoMovieMotionHumanProp = {
      subject: "string",
      frame: { position: origin, rotation: IDENTITY },
      points: {},
      motion: (film: number): IAutoMovieRigidTransform => ({
        position: AutoMovieEngineVector3.add(origin, {
          x: 0,
          y: 0.008 * (film - context.offset - start),
          z: 0,
        }),
        rotation: IDENTITY,
      }),
    };
    const bowContext: IAutoMovieMotionHumanActionContext = {
      ...context,
      prop: (name: string): ReturnType<typeof context.prop> =>
        name === string.subject
          ? { prop: string, frame: string.motion! }
          : context.prop(name),
    };
    const request = {
      phases,
      start: "stroke",
      end: "settle",
      effector: { type: "held", prop: "tool", site: "tip" },
      frame: { type: "root", entity: "string" },
      path: {
        type: "polyline",
        points: [ZERO, { x: 0.008, y: 0, z: 0 }, { x: 0.026, y: 0, z: 0 }],
      },
      ratios: [0, 0.5, 1],
      elbow: {
        type: "pole",
        target: {
          type: "world",
          transform: { position: elbow, rotation: IDENTITY },
        },
      },
    } as const;
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanTrace.along(
      bowContext,
      request,
    ));
    const display: (time: number) => IAutoMovieRigidTransform =
      prepareTraceDisplay(bowContext, phases, part);
    for (const [ratio, x] of [
      [0, 0],
      [0.25, 0.004],
      [0.5, 0.008],
      [0.75, 0.017],
    ] as const) {
      const time: number = start + (end - start) * ratio;
      const wrist: IAutoMovieRigidTransform = display(time);
      const sounding: IAutoMovieVector3 = {
        x: origin.x,
        y: origin.y + 0.008 * (time - start),
        z: origin.z,
      };
      const hair: IAutoMovieVector3 = toolPoint(wrist, wristToTool, TIP);
      const frog: IAutoMovieVector3 = toolPoint(wrist, wristToTool, HAIR_FROG);
      const tip: IAutoMovieVector3 = toolPoint(wrist, wristToTool, HAIR_TIP);
      assert.ok(AutoMovieEngineVector3.distance(
          hair,
          AutoMovieEngineVector3.add(sounding, { x, y: 0, z: 0 }),
        ) <= AutoMovieEngineFilmTolerance.REFINEMENT, `the beat advances the hair by the authored distance at ${ratio}`);
      assert.ok(AutoMovieEngineMath.preparePointSegmentDistance(frog, tip)(sounding) <=
          AutoMovieEngineFilmTolerance.RIGID, `finite bow hair stays on the sounding point at ${ratio}`);
    }
    assert.deepEqual(traceRefusal(AutoMovieMotionHumanTrace.along(bowContext, { ...request, ratios: [0, 0, 1] }))?.axis, "ratios", "equal consecutive beat ratios are refused");
  }

  const IDENTITY: IAutoMovieRigidTransform["rotation"] = {
    x: 0,
    y: 0,
    z: 0,
    w: 1,
  };

  const TIP: IAutoMovieVector3 = { x: 0.03, y: -0.015, z: 0.01 };

  const HAIR_FROG: IAutoMovieVector3 = { ...TIP, x: TIP.x - 0.06 };

  const HAIR_TIP: IAutoMovieVector3 = { ...TIP, x: TIP.x + 0.06 };

  interface ITraceFixture {
    context: IAutoMovieMotionHumanActionContext;
    phases: IAutoMovieMotionHumanPhases<"start" | "ready" | "stroke" | "settle" | "end">;
    origin: IAutoMovieVector3;
    wristToTool: IAutoMovieRigidTransform;
    elbow: IAutoMovieVector3;
  }

  /** Start with a bent arm and a grip whose offset is known to the oracle. */
  async function traceFixture(): Promise<ITraceFixture> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rest: IAutoMovieMotionHumanPosture = motionActionContext(
      body,
      {},
    ).entry.posture;
    const posture: IAutoMovieMotionHumanPosture = {
      ...rest,
      joints: {
        ...rest.joints,
        rightUpperArm: [35, 22, 0],
        rightLowerArm: [75, 0, 0],
      },
    };
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const bones = body.poseResolution.prepareBones(["rightHand", "rightLowerArm"])
      .map(display(posture));
    const wrist: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex.rightHand]!;
    const wristToTool: IAutoMovieRigidTransform = {
      position: { x: 0.025, y: -0.01, z: 0.015 },
      rotation: AutoMovieEngineQuaternion.inverse(wrist.worldRotation),
    };
    const tool: IAutoMovieMotionHumanProp = {
      subject: "tool",
      frame: { position: ZERO, rotation: IDENTITY },
      points: { tip: { point: TIP, normal: UP } },
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture,
        offset: 4,
        holds: { right: tool.subject },
        carried: { right: wristToTool },
        props: [tool],
      },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "ready" | "stroke" | "settle"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "ready", length: 0.25, fixed: true },
        { name: "stroke", length: 0.75, fixed: true },
        { name: "settle", length: 0.25, fixed: true },
      ],
    }));
    const origin: IAutoMovieVector3 = toolPoint(
      { position: wrist.worldPosition, rotation: wrist.worldRotation },
      wristToTool,
      TIP,
    );
    return {
      context,
      phases,
      origin,
      wristToTool,
      elbow: bones[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition,
    };
  }

  /** Read the wrist the prepared action displays through the public evaluator. */
  function prepareTraceDisplay(
    context: IAutoMovieMotionHumanActionContext,
    phases: ITraceFixture["phases"],
    part: IAutoMovieMotionHumanPreparedPart,
  ): (time: number) => IAutoMovieRigidTransform {
    const { body }: IAutoMovieMotionHumanActionContext = context;
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: preparedMotion.part(),
      parts: [part],
    }));
    const inputs = motion.inputs.map(({ target }) =>
      AutoMovieMotionHumanFrame.prepareSample(context, { target }),
    );
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const demand = body.poseResolution.prepareBones(["rightHand"]);
    return (time: number): IAutoMovieRigidTransform => {
      const posture: IAutoMovieMotionHumanPosture = read(
        time,
        inputs.map((input: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample => requireMotionValue(input(time))),
        undefined,
        context.entry.posture,
      );
      const wrist: IAutoMovieResolvedBone = demand.map(display(posture))[
        AutoMovieEngineBoneIndex.rightHand
      ]!;
      return { position: wrist.worldPosition, rotation: wrist.worldRotation };
    };
  }

  /** Place the independently known fixture point with its rigid grip offset. */
  function toolPoint(
    wrist: IAutoMovieRigidTransform,
    carried: IAutoMovieRigidTransform,
    point: IAutoMovieVector3,
  ): IAutoMovieVector3 {
    return AutoMovieEngineRigidTransform.preparePoint(wrist)(
      AutoMovieEngineRigidTransform.preparePoint(carried)(point),
    );
  }

  test("An unequal two-segment course consumes time in proportion to distance", async () => {
    await pace();
    await bowContact();
  });
});
