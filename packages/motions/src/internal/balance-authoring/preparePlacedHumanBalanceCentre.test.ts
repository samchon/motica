import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanPosture, IAutoMovieVector3 } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { preparePlacedHumanBalanceCentre } from "./preparePlacedHumanBalanceCentre";

describe("preparePlacedHumanBalanceCentre", () => {
  test("places the standing centre symmetrically between left and right supports and translates rigidly with root", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const read = preparePlacedHumanBalanceCentre(context);
    const origin: IAutoMovieMotionHumanPosture = context.entry.posture;
    const [centre, base]: [IAutoMovieVector3, IAutoMovieVector3[]] = requireMotionValue(read(origin));

    assert.ok(Math.abs(centre.x) <= 1e-3);
    assert.ok(base.some((p: IAutoMovieVector3): boolean => p.x < -0.02));
    assert.ok(base.some((p: IAutoMovieVector3): boolean => p.x > 0.02));

    const delta: IAutoMovieVector3 = { x: 2, y: 0.35, z: -1.5 };
    const shiftVec = (v: IAutoMovieVector3): IAutoMovieVector3 => ({
      x: v.x + delta.x,
      y: v.y + delta.y,
      z: v.z + delta.z,
    });
    const shifted: IAutoMovieMotionHumanPosture = {
      ...origin,
      root: shiftVec(origin.root),
      limbs: {
        ...origin.limbs,
        ...(origin.limbs?.leftLeg === undefined
          ? {}
          : {
              leftLeg: {
                ...origin.limbs.leftLeg,
                point: shiftVec(origin.limbs.leftLeg.point),
                ...(origin.limbs.leftLeg.bend === undefined
                  ? {}
                  : { bend: shiftVec(origin.limbs.leftLeg.bend) }),
              },
            }),
        ...(origin.limbs?.rightLeg === undefined
          ? {}
          : {
              rightLeg: {
                ...origin.limbs.rightLeg,
                point: shiftVec(origin.limbs.rightLeg.point),
                ...(origin.limbs.rightLeg.bend === undefined
                  ? {}
                  : { bend: shiftVec(origin.limbs.rightLeg.bend) }),
              },
            }),
      },
    };
    const [shiftedCentre, shiftedBase]: [IAutoMovieVector3, IAutoMovieVector3[]] = requireMotionValue(read(shifted));
    assert.ok(Math.abs(shiftedCentre.x - (centre.x + delta.x)) <= 1e-9);
    assert.ok(Math.abs(shiftedCentre.y - (centre.y + delta.y)) <= 1e-9);
    assert.ok(Math.abs(shiftedCentre.z - (centre.z + delta.z)) <= 1e-9);
    assert.equal(shiftedBase.length, base.length);
    for (let i: number = 0; i < base.length; ++i) {
      assert.ok(Math.abs(shiftedBase[i]!.x - (base[i]!.x + delta.x)) <= 1e-9);
      assert.ok(Math.abs(shiftedBase[i]!.y - (base[i]!.y + delta.y)) <= 1e-9);
      assert.ok(Math.abs(shiftedBase[i]!.z - (base[i]!.z + delta.z)) <= 1e-9);
    }
  });
});
