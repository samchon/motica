import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { TrajectoryHumanLegsSeeded } from "../rider-placement/mount-transfers/TrajectoryHumanLegsSeeded";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import { trajectoryHumanLegs } from "./trajectoryHumanLegs";

describe("trajectoryHumanLegs", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context = motionActionContext(body, {});
  const stand = prepareStandPosture(body)({ x: 0, y: 0, z: 0 }, 0);

  test("stamps order-independent leg swivel seeds onto leg goals and preserves postures without leg goals", () => {
    const postureAt = (t: number): IAutoMovieMotionHumanPosture => ({
      ...stand,
      root: { ...stand.root, y: stand.root.y - 0.08 * Math.sin(Math.PI * t) },
    });
    const stamp: TrajectoryHumanLegsSeeded = requireMotionValue(trajectoryHumanLegs({
      body,
      posture: postureAt,
      span: { start: 0, end: 0.5 },
      entry: context.entry.pose,
    }));

    const times: readonly number[] = [0, 0.25, 0.5];
    const forward = times.map((t) => stamp(postureAt(t), t));
    for (const posed of forward) {
      assert.ok(posed.limbs.leftLeg?.seed !== undefined);
      assert.ok(posed.limbs.rightLeg?.seed !== undefined);
    }
    const reversed = [...times].reverse().map((t) => stamp(postureAt(t), t)).reverse();
    assert.deepEqual(reversed, forward);

    const legless: IAutoMovieMotionHumanPosture = { ...stand, limbs: {} };
    assert.equal(stamp(legless, 0.25), legless);
  });
});
