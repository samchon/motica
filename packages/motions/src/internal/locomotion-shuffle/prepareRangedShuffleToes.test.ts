import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { prepareHumanFootRotation } from "../foot-support/prepareHumanFootRotation";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import { prepareHumanLegTrack } from "../prepared-tracks/prepareHumanLegTrack";
import { prepareRangedShuffleToes } from "./prepareRangedShuffleToes";

describe("prepareRangedShuffleToes", () => {
  test("extends toes by the positive heel-rise pitch delta between the flat pitch and the risen foot track", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {});
    const foot = ctx.entry.feet.right;
    const turnFoot = prepareHumanFootRotation(0, 0);

    const ranged = prepareHumanLegTrack(ctx, {
      side: "right",
      start: 0,
      end: 0.6,
      keys: [
        { type: "stop", time: 0, ankle: foot.ankle, rotation: turnFoot(0) },
        { type: "pass", time: 0.3, ankle: foot.ankle, rotation: turnFoot(-18) },
        { type: "stop", time: 0.6, ankle: foot.ankle, rotation: turnFoot(0) },
      ],
    });

    // The flat foot stands level: pitch 0 at every second.
    const toeTrack = prepareRangedShuffleToes(ctx, () => 0, ranged);
    assert.equal(toeTrack.bone, "rightToes");
    const angles = prepareReadPreparedVector(toeTrack.angles);
    assert.ok(nclose(angles(0).x, 0, 1e-6));
    assert.ok(nclose(angles(0.3).x, 18, 1e-4));
    assert.ok(nclose(angles(0.6).x, 0, 1e-6));
  });
});
