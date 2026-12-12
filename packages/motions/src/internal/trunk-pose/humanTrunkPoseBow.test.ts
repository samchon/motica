import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { humanTrunkPoseBow } from "./humanTrunkPoseBow";

describe("humanTrunkPoseBow", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const standing: IAutoMovieMotionHumanPosture = {
    root: { x: 1, y: 0.9, z: 2 },
    yaw: 90,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  };
  const hip = (posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 =>
    AutoMovieEngineVector3.add(
      posture.root,
      AutoMovieEngineQuaternion.rotateVector(humanPostureHeading(posture), body.rest[AutoMovieEngineBoneIndex.hips]!),
    );

  test("writes the peak pitch times the clamped weight on the root and the trunk, the hips still", () => {
    const bow: IAutoMovieMotionHumanPrimitive = requireMotionValue(humanTrunkPoseBow(
      { body, standing, peak: 40, start: 0, end: 2, weight: (seconds: number): number => seconds },
      null,
    ));
    // Weight 0.5 gives half the peak; weight 2 clamps to 1, the whole peak.
    assert.equal(bow.write(standing, 0.5).pitch, 20);
    const full: IAutoMovieMotionHumanPosture = bow.write(standing, 2);
    assert.equal(full.pitch, 40);
    assert.ok(vclose(hip(full), hip(standing), 1e-12));
    assert.deepEqual([...bow.channels], ["root", "trunk"]);
  });

  test("refuses a peak that is not positive", () => {
    for (const peak of [0, -10]) {
      const result: ReturnType<typeof humanTrunkPoseBow> = humanTrunkPoseBow(
        { body, standing, peak, start: 0, end: 1, weight: (): number => 1 }, null,
      );
      assert.equal(result.value, null);
      assert.equal(readMotionFinding(result).axis, "peak");
      assert.equal(readMotionFinding(result).value, peak);
    }
  });

  test("declines a trunk correction that would overwrite the bow's pitch", () => {
    const result: ReturnType<typeof humanTrunkPoseBow> = humanTrunkPoseBow(
      { body, standing, peak: 20, start: 0, end: 1, weight: (): number => 1 },
      { by: "trunk", start: 0, end: 1, weight: 1, ramp: { in: 0, out: 0 } },
    );
    assert.equal(result.value, null);
    assert.equal(readMotionFinding(result).axis, "balance.by");
    assert.equal(readMotionFinding(result).value, "trunk");
  });
});
