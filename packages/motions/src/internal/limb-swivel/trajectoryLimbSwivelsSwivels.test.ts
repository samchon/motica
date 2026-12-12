import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { TrajectoryLimbSwivelsReader } from "./TrajectoryLimbSwivelsReader";
import { humanArmTrajectoryGrid } from "../arm-trajectory/humanArmTrajectoryGrid";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import { trajectoryLimbSwivelsSwivels } from "./trajectoryLimbSwivelsSwivels";

describe("trajectoryLimbSwivelsSwivels", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const stand = prepareStandPosture(body)({ x: 0, y: 0, z: 0 }, 0);

  test("continues prescribed entry swivels across the span, clamps outside seconds, and reuses grid samples without rereading posture", () => {
    const postureAt = (t: number): IAutoMovieMotionHumanPosture => ({
      ...stand,
      root: { ...stand.root, y: stand.root.y - 0.05 * t },
    });
    const times = humanArmTrajectoryGrid({
      start: 0,
      end: 0.25,
      ready: 0,
      relax: 0,
      knots: [],
    });
    const postures = times.map(postureAt);

    let postureReads: number = 0;
    const reader: TrajectoryLimbSwivelsReader = requireMotionValue(trajectoryLimbSwivelsSwivels({
      body,
      posture: (t: number): IAutoMovieMotionHumanPosture => {
        ++postureReads;
        return postureAt(t);
      },
      limbs: ["leftLeg", "rightLeg"],
      span: { start: 0, end: 0.25 },
      grid: { times, postures },
    }));

    // All grid knots matched prepared samples, and sampling performs zero preparation reads.
    assert.equal(postureReads, 0);

    const startSeeds = reader(0);
    const midSeeds = reader(0.125);
    const endSeeds = reader(0.25);
    assert.ok(startSeeds.leftLeg !== undefined && startSeeds.rightLeg !== undefined);
    assert.ok(endSeeds.leftLeg !== undefined && endSeeds.rightLeg !== undefined);
    assert.deepEqual(reader(-1), startSeeds);
    assert.deepEqual(reader(2), endSeeds);
    assert.deepEqual(reader(0.125), midSeeds);
    // Left-limb swivel seeds are expressed in their mirror image (right-side convention),
    // so a bilaterally symmetric stance yields matching left and right leg swivels.
    assert.equal(startSeeds.leftLeg.branch, startSeeds.rightLeg.branch);
    assert.ok(nclose(startSeeds.leftLeg.swivel, startSeeds.rightLeg.swivel, 1e-5));
    assert.equal(endSeeds.leftLeg.branch, endSeeds.rightLeg.branch);
    assert.ok(nclose(endSeeds.leftLeg.swivel, endSeeds.rightLeg.swivel, 1e-5));
    assert.equal(postureReads, 0);
  });
});
