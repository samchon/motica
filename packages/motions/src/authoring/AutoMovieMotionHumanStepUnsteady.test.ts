import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanGait,
  AutoMovieMotionHumanStep,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { WALK_TEMPO_HOLD } from "../internal/walk-tempo/WALK_TEMPO_HOLD";

const TO: IAutoMovieVector3 = { x: 0, y: 0, z: 5 };

/** The heel strikes in time order, each with the side whose stance it starts. */
function strikes(
  prepared: Pick<IAutoMovieMotionHumanPreparedPart, "events">,
): { side: "left" | "right"; time: number }[] {
  return prepared.events
    .filter((event: IAutoMovieMotionEvent): boolean =>
      /^(left|right)HeelStrike\d+$/.test(event.name),
    )
    .map((event: IAutoMovieMotionEvent) => ({
      side: event.name.startsWith("left") ? ("left" as const) : ("right" as const),
      time: event.time,
    }))
    .sort((a, b): number => a.time - b.time);
}

/** The seconds of each step, from one heel strike to the next. */
function steps(prepared: Pick<IAutoMovieMotionHumanPreparedPart, "events">): number[] {
  const list = strikes(prepared);
  return list.slice(1).map((next, i: number): number => next.time - list[i]!.time);
}

/** Prepare the walking base on the occurrence's clock. */
function planWalk(
  body: IAutoMovieMotionHumanBody,
  params: IAutoMovieMotionHumanWalkParams,
  seed?: string,
): ReturnType<typeof AutoMovieMotionHumanStep.prepareWalk> {
  return AutoMovieMotionHumanStep.prepareWalk(
    motionActionContext(body, params, seed === undefined ? {} : { seed }),
    params,
  );
}

/** Read the base of an admitted walking fixture. */
function walk(
  body: IAutoMovieMotionHumanBody,
  params: IAutoMovieMotionHumanWalkParams,
  seed?: string,
): IAutoMovieMotionHumanPreparedPart {
  return requireMotionValue(planWalk(body, params, seed)).base;
}

/** Expect a refusal on one axis, with the given value. */
function refused(
  axis: string,
  value: number,
  result: IAutoMovieResult<unknown, IAutoMovieMotionError>,
): void {
  const finding: IAutoMovieMotionError = readMotionFinding(result);
  assert.equal(finding.kind, "parameter");
  assert.equal(finding.path, axis);
  assert.equal(finding.value, value);
}

/**
 * The walk command's unsteady options, a limp, a step width and an
 * unevenness, change its step times and width by their stated shares.
 *
 * Scenarios:
 *
 * 1. A left limp of share 0.15, steps otherwise even, makes each step whose
 *    heel strike lands on the left leg 0.85 times and each on the right 1.15
 *    times the same slow walk's step without the limp.
 * 2. With one seed, a walk of unevenness 2 departs from the even walk's step
 *    times twice as far as the walk of unevenness 1, step for step, wherever
 *    neither reaches the 0.2 hold.
 * 3. Played straight ahead, a walk of width 0.2 sets the ankles at its
 *    interior heel strikes 0.2 hip heights apart across the walk on average,
 *    within 0.03 m, and the default walk 0.1.
 * 4. A limp share of 0 or past the clock's hold, a width below 0 and a
 *    negative unevenness are each refused on their axis, beside an admitted
 *    share at the hold, width 0 and unevenness 0.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names each option, the shares and the hold they are measured against.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public `Step.prepareWalk` and reads its heel strikes and refusals, and prepares `Gait.walk` once to read its own displayed ankles through `AutoMovieMotionHumanEvaluator`, without a whole take.
 * @evidence contracts/development/testing.md#independent-expectations The limp ratios are 1 minus and plus the share (Perry and Burnfield's antalgic gait), unevenness scales the same seeded deviation linearly, and the width is the stated share of the body's hip height.
 */
describe("AutoMovieMotionHumanStep.prepareWalk unsteady options", () => {
  test("a limp shortens the spared leg's steps by its share", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const even: number[] = steps(walk(body, { to: TO, pace: "slow", unevenness: 0 }));
    const prepared: IAutoMovieMotionHumanPreparedPart = walk(body, {
      to: TO,
      pace: "slow",
      unevenness: 0,
      limp: { side: "left", share: 0.15 },
    });
    const sides = strikes(prepared);
    const limped: number[] = steps(prepared);
    assert.equal(limped.length, even.length);
    assert.ok(limped.length >= 4, `${limped.length} steps`);
    limped.forEach((seconds: number, i: number): void => {
      const ratio: number = sides[i]!.side === "left" ? 0.85 : 1.15;
      assert.ok(
        nclose(seconds, even[i]! * ratio, 1e-6),
        `step ${i} on the ${sides[i]!.side}: ${seconds} s against ${even[i]! * ratio} s`,
      );
    });
  });

  test("unevenness scales the seeded step deviations", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const of = (unevenness: number): number[] =>
      steps(walk(body, { to: TO, pace: "slow", unevenness }, "lurch"));
    const even: number[] = of(0);
    const once: number[] = of(1);
    const twice: number[] = of(2);
    let compared: number = 0;
    even.forEach((planned: number, i: number): void => {
      if (!nclose(twice[i]! / planned, 1, 0.2 - 1e-9)) return;
      ++compared;
      assert.ok(
        nclose(twice[i]! - planned, 2 * (once[i]! - planned), 1e-6),
        `step ${i}: ${twice[i]! - planned} s against ${2 * (once[i]! - planned)} s`,
      );
    });
    assert.ok(compared >= 3, `${compared} steps compared`);
    assert.ok(once.some((seconds: number, i: number): boolean => !nclose(seconds, even[i]!, 1e-4)));
  });

  test("a wide walk sets the feet its width apart", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    // One prepared walk, read on its own clock: no whole take.
    function apart(params: IAutoMovieMotionHumanWalkParams): number {
      const context = motionActionContext(body, params, { seed: "wide" });
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanGait.walk(context));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const display = motionActionContext.prepareDisplay(body);
      const gaps: number[] = strikes(motion)
        .slice(1, -1)
        .map(({ time }): number => {
          const bones = display(read(time, [], undefined, context.entry.posture)).bones;
          return Math.abs(
            bones[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition.x -
              bones[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition.x,
          );
        });
      assert.ok(gaps.length >= 2, `${gaps.length} interior heel strikes`);
      return gaps.reduce((a: number, b: number): number => a + b, 0) / gaps.length;
    }
    const hip: number = body.measure.hipHeight;
    const wide: number = apart({ to: TO, pace: "slow", width: 0.2 });
    assert.ok(nclose(wide, 0.2 * hip, 0.03), `wide ankles ${wide} m apart against ${0.2 * hip} m`);
    const plain: number = apart({ to: TO, pace: "slow", unevenness: 1 });
    assert.ok(nclose(plain, 0.1 * hip, 0.03), `walk ankles ${plain} m apart against ${0.1 * hip} m`);
  });

  test("refuses shares beyond the gait clock's ranges", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const go = (params: Omit<IAutoMovieMotionHumanWalkParams, "to">) =>
      planWalk(body, { to: TO, ...params });
    // A limp share past the clock's hold would be clamped unseen.
    refused("limp.share", WALK_TEMPO_HOLD + 0.05,
      go({ limp: { side: "right", share: WALK_TEMPO_HOLD + 0.05 } }));
    refused("limp.share", 0, go({ limp: { side: "right", share: 0 } }));
    requireMotionValue(go({ limp: { side: "right", share: WALK_TEMPO_HOLD } }));
    // A width below 0 swaps the feet's sides; 0 walks them on one line.
    refused("width", -0.05, go({ width: -0.05 }));
    requireMotionValue(go({ width: 0 }));
    // A negative multiple of the drawn variation has no meaning.
    refused("unevenness", -0.5, go({ unevenness: -0.5 }));
    requireMotionValue(go({ unevenness: 0 }));
  });
});
