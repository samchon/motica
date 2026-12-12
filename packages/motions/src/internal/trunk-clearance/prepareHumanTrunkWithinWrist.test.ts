import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanBody, IAutoMovieQuaternion } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IHumanTrunkPoseWrist } from "../trunk-pose/IHumanTrunkPoseWrist";
import { prepareHumanTrunkWithinWrist } from "./prepareHumanTrunkWithinWrist";

describe("prepareHumanTrunkWithinWrist", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const posture = context.entry.posture;
  const h: number = Math.SQRT1_2;
  // A quarter turn about +Y carries +X to -Z.
  const quarter: IAutoMovieQuaternion = { x: 0, y: h, z: 0, w: h };
  const target = { type: "world" as const, transform: { position: { x: 0.2, y: 1, z: 0.6 }, rotation: quarter } };

  test("reads a hand goal at its target frame with the margin's reach", () => {
    const wrist: IHumanTrunkPoseWrist = requireMotionValue(prepareHumanTrunkWithinWrist(context, {
      lean: { goal: { effector: { type: "hand", side: "left" }, target }, start: 0, time: 1, end: 2 },
      reach: 0.55,
    })(1))(posture);
    assert.equal(wrist.side, "left");
    assert.equal(wrist.reach, 0.55);
    assert.deepEqual(wrist.point, target.transform.position);
    assert.deepEqual(wrist.rotation, quarter);
    assert.equal(wrist.from, undefined);
    assert.equal(wrist.approach, undefined);
  });

  test("carries the goal's offset and approach through the target's rotation", () => {
    const wrist: IHumanTrunkPoseWrist = requireMotionValue(prepareHumanTrunkWithinWrist(context, {
      lean: {
        goal: { effector: { type: "hand", side: "right" }, target, offset: { position: { x: 0.1, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }, approach: { x: 1, y: 0, z: 0 } },
        start: 0,
        time: 1,
        end: 2,
      },
      reach: 0.55,
    })(1))(posture);
    assert.ok(vclose(wrist.point, { x: 0.2, y: 1, z: 0.5 }, 1e-12));
    assert.ok(vclose(wrist.approach!, { x: 0, y: 0, z: -1 }, 1e-12));
  });

  test("starts a head point's hinge from the point on the posture", () => {
    const wrist: IHumanTrunkPoseWrist = requireMotionValue(prepareHumanTrunkWithinWrist(context, {
      lean: { goal: { effector: { type: "head" }, target }, start: 0, time: 1, end: 2 },
      reach: 0.01,
    })(1))(posture);
    assert.ok(wrist.from !== undefined);
    // A standing adult's forehead lies between 1.3 and 2.0 m above the floor.
    assert.ok(1.3 < wrist.from.y && wrist.from.y < 2.0);
  });
});
