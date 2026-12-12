import { qclose, vclose } from "@automovie/config";
import type { IAutoMovieResolvedBone } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

import { prepareHumanAidWalkGripPalm } from "./prepareHumanAidWalkGripPalm";

describe("prepareHumanAidWalkGripPalm", () => {
  test("agrees between the fast stance-refit path and the full-resolve path on the fitted wrist bone", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {});
    const readPalm = prepareHumanAidWalkGripPalm(body, "right");
    const armGoal = {
      point: { x: -0.24, y: 0.9, z: 0.18 },
      bend: { x: -0.3, y: 0.1, z: -0.4 },
      planted: false,
    };

    const fastWrist: IAutoMovieResolvedBone = requireMotionValue(readPalm(ctx.entry.posture, armGoal));
    const fullWrist: IAutoMovieResolvedBone = requireMotionValue(readPalm(
      { ...ctx.entry.posture, digits: {} },
      armGoal,
    ));

    assert.ok(vclose(fastWrist.worldPosition, fullWrist.worldPosition, 1e-9));
    assert.ok(qclose(fastWrist.worldRotation, fullWrist.worldRotation, 1e-9));
  });
});
