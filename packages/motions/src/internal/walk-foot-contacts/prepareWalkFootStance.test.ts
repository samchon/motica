import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanWalkFoot,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixture } from "../test/human/fixtures/humanFixture";
import { prepareHumanFootPoint } from "../dance-choreography/prepareHumanFootPoint";
import { HumanFootRotation } from "../foot-support/HumanFootRotation";
import type { IHumanFootOffsetBody } from "../foot-support/IHumanFootOffsetBody";
import { humanFootHeadingPitch } from "../foot-support/humanFootHeadingPitch";
import { prepareWalkFootStance } from "./prepareWalkFootStance";
import { WALK_FOOT_STANCE_HEEL_SHARE } from "./WALK_FOOT_STANCE_HEEL_SHARE";
import { WALK_FOOT_STANCE_STRIKE } from "./WALK_FOOT_STANCE_STRIKE";

/** Rounding of a pitch read back from a rotation, degrees. */
const DEGREES: number = 1e-9;

async function body(): Promise<IHumanFootOffsetBody> {
  const rest: (IAutoMovieVector3 | undefined)[] = [];
  rest[AutoMovieEngineBoneIndex.leftFoot] = { x: 0.09, y: 0.08, z: 0 };
  rest[AutoMovieEngineBoneIndex.leftToes] = { x: 0.09, y: 0.02, z: 0.13 };
  return { rest, surfaces: (await humanFixture("m-average")).surfaces };
}

const FLAT: IAutoMovieMotionHumanFoot.IPlacement = {
  ankle: { x: 0.1, y: 0.08, z: 0.3 },
  rotation: HumanFootRotation(0, 0),
};

function pitchOf(
  foot: (seconds: number) => IAutoMovieMotionHumanWalkFoot.IFoot,
  seconds: number,
): number {
  return humanFootHeadingPitch(foot(seconds).placement.rotation).pitch;
}

describe("prepareWalkFootStance", () => {
  /**
   * A forefoot arrival keeps its contact point and does not flatten the foot.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Reads the ordinary stance primitive at opening, push-off and arrival keys.
   * @evidence contracts/development/testing.md#independent-expectations Counter-rotation keeps the toe pad at its flat-foot world position while the heel lifts. The already raised entry and the prescribed arrival pitch are retained at their seams.
   */
  test("keeps a walking arrival on its forefoot and preserves the pad while the toes articulate", async () => {
    const offsets: IHumanFootOffsetBody = await body();
    const stance = prepareWalkFootStance(offsets, "left");
    const elevation = 14.7;
    const arrival = stance(FLAT, 0, 2, Infinity, -40, 1, elevation, false, 1, true);
    const toeAt = prepareHumanFootPoint(offsets, "left", "toe");
    const heelAt = prepareHumanFootPoint(offsets, "left", "heel")();
    const flatToe = toeAt()(FLAT);
    const flatHeel = heelAt(FLAT);
    const entered = stance(FLAT, 0, -Infinity, 2, -40, 1, elevation, false, 1, true, 8);
    const passing = stance(FLAT, 0, 1, 2, -40, 1, elevation, false, 1, true);
    for (const frame of [arrival(2), arrival(2.2), passing(1.5), passing(2)]) {
      assert.equal(frame.forefoot, true);
      assert.ok(frame.toes >= elevation - DEGREES);
      assert.ok(heelAt(frame.placement).y > flatHeel.y);
      const pad = toeAt(frame.toes)(frame.placement);
      for (const axis of ["x", "y", "z"] as const)
        assert.ok(Math.abs(pad[axis] - flatToe[axis]) < 1e-12, axis);
    }
    assert.ok(Math.abs(pitchOf(arrival, 2) + elevation) < DEGREES);
    assert.ok(Math.abs(pitchOf(arrival, 2.2) + elevation) < DEGREES);
    assert.ok(Math.abs(pitchOf(entered, 0) + 8) < DEGREES);
    assert.ok(Math.abs(pitchOf(entered, 0.5) + elevation) < DEGREES);
  });

  test("strikes a raised gait's closing stance toes-up and lays it flat at the walking hand-over", async () => {
    // A 0.3 s step period lands on a walking stance of (2 - 0.8) x 0.3 = 0.36 s.
    const landing: number = 0.36;
    const closing: (seconds: number) => IAutoMovieMotionHumanWalkFoot.IFoot = prepareWalkFootStance(await body(), "left")(
      FLAT, 0, 2, Infinity, -55, 0.15, 20, false, landing,
    );
    assert.ok(Math.abs(pitchOf(closing, 2) - WALK_FOOT_STANCE_STRIKE) <= DEGREES);
    assert.ok(Math.abs(pitchOf(closing, 2 + WALK_FOOT_STANCE_HEEL_SHARE * landing)) <= DEGREES);
  });

  test("takes a raised stance's push over from the held heel with no jump in its rate", async () => {
    const raised: (seconds: number) => IAutoMovieMotionHumanWalkFoot.IFoot = prepareWalkFootStance(await body(), "left")(FLAT, 0, 1, 1.2, -55, 0.2, 20);
    // The push starts at the second half of the 0.2 s stance, at the held 20 degrees.
    const rise: number = 1.1;
    assert.ok(Math.abs(pitchOf(raised, rise) + 20) <= DEGREES);
    // Where a take-over by `min` would have met the held pitch: the share at
    // which the push's minimum-jerk curve reaches 20 of its 55 degrees.
    let low: number = 0;
    let high: number = 1;
    for (let i: number = 0; i < 50; i++) {
      const middle: number = (low + high) / 2;
      const s: number = 10 * middle ** 3 - 15 * middle ** 4 + 6 * middle ** 5;
      if (s < 20 / 55) low = middle;
      else high = middle;
    }
    const meet: number = rise + ((low + high) / 2) * (1.2 - rise);
    const h: number = 1e-4;
    const left: number = (pitchOf(raised, meet) - pitchOf(raised, meet - h)) / h;
    const right: number = (pitchOf(raised, meet + h) - pitchOf(raised, meet)) / h;
    assert.ok(Math.abs(right - left) < 0.02 * Math.abs(left), `${left} vs ${right}`);
  });

  // A stance struck at 1 s and left at 2 s, pushing to 40 degrees toes-down:
  // the heel rocker ends at 1.12 s and the forefoot rocker starts at 1.5 s.
  async function stance(): Promise<(seconds: number) => IAutoMovieMotionHumanWalkFoot.IFoot> {
    return prepareWalkFootStance(await body(), "left")(FLAT, 0, 1, 2, -40, 1);
  }

  test("strikes toes-up with the toes unflexed", async () => {
    const foot: (seconds: number) => IAutoMovieMotionHumanWalkFoot.IFoot = await stance();
    assert.ok(Math.abs(pitchOf(foot, 1) - WALK_FOOT_STANCE_STRIKE) <= DEGREES);
    assert.equal(foot(1).toes, 0);
  });

  test("stands flat on its footprint between the rockers", async () => {
    const foot: (seconds: number) => IAutoMovieMotionHumanWalkFoot.IFoot = await stance();
    const between: IAutoMovieMotionHumanWalkFoot.IFoot = foot(1.3);
    for (const axis of ["x", "y", "z"] as const)
      assert.ok(Math.abs(between.placement.ankle[axis] - FLAT.ankle[axis]) <= 1e-12, axis);
    assert.ok(Math.abs(pitchOf(foot, 1.3)) <= DEGREES);
    assert.equal(between.toes, 0);
  });

  test("leaves at its push pitch with the toes extended by as much", async () => {
    const foot: (seconds: number) => IAutoMovieMotionHumanWalkFoot.IFoot = await stance();
    assert.ok(Math.abs(pitchOf(foot, 2) + 40) <= DEGREES);
    assert.ok(Math.abs(foot(2).toes - 40) <= DEGREES);
  });

  test("turns about the heel, then the ball, neither sliding", async () => {
    const offsets: IHumanFootOffsetBody = await body();
    const foot: (seconds: number) => IAutoMovieMotionHumanWalkFoot.IFoot = await stance();
    const heelAt: (placement: IAutoMovieMotionHumanFoot.IPlacement) => IAutoMovieVector3 =
      prepareHumanFootPoint(offsets, "left", "heel")();
    const ballAt: (placement: IAutoMovieMotionHumanFoot.IPlacement) => IAutoMovieVector3 =
      prepareHumanFootPoint(offsets, "left", "mtp")();
    const heel: IAutoMovieVector3 = heelAt(FLAT);
    const ball: IAutoMovieVector3 = ballAt(FLAT);
    const rolledHeel: IAutoMovieVector3 = heelAt(foot(1.05).placement);
    const rolledBall: IAutoMovieVector3 = ballAt(foot(1.8).placement);
    for (const axis of ["x", "y", "z"] as const) {
      assert.ok(Math.abs(rolledHeel[axis] - heel[axis]) <= 1e-12, `heel ${axis}`);
      assert.ok(Math.abs(rolledBall[axis] - ball[axis]) <= 1e-12, `ball ${axis}`);
    }
  });
});
