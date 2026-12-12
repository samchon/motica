import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanPosture, IAutoMovieVector3 } from "@automovie/interface";

import { requireMotionValue } from "../test/motions/requireMotionValue";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanTrunkTargetDirection } from "./prepareHumanTrunkTargetDirection";

describe("prepareHumanTrunkTargetDirection", async () => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(await humanFixtureBody("m-average"), {});
  const rest: IAutoMovieVector3 = context.body.rest[AutoMovieEngineBoneIndex.hips]!;
  const origin: IAutoMovieVector3 = { x: 2, y: 1.5, z: -1 };
  const target = {
    type: "world" as const,
    transform: { position: origin, rotation: AutoMovieEngineQuaternion.identity() },
  };
  const posture = (yaw: number): IAutoMovieMotionHumanPosture => ({
    ...context.entry.posture,
    root: { x: 0.5, y: 0, z: 0.25 },
    yaw,
    pitch: 0,
    roll: 0,
  });

  test("points from the hips, the root plus the rest hips, to the target's origin", (): void => {
    const toward: IAutoMovieVector3 = requireMotionValue(prepareHumanTrunkTargetDirection(context, { type: "target", target })(posture(0), 0));
    assert.ok(vclose(toward, { x: 2 - 0.5 - rest.x, y: 1.5 - rest.y, z: -1 - 0.25 - rest.z }, 1e-12));
  });

  test("turns the rest hips by the posture's heading", (): void => {
    // A half turn about +Y negates the hips' rest x and z.
    const toward: IAutoMovieVector3 = requireMotionValue(prepareHumanTrunkTargetDirection(context, { type: "target", target })(posture(180), 0));
    assert.ok(vclose(toward, { x: 2 - 0.5 + rest.x, y: 1.5 - rest.y, z: -1 - 0.25 + rest.z }, 1e-9));
  });

  test("points the opposite way when asked away", (): void => {
    const toward: IAutoMovieVector3 = requireMotionValue(prepareHumanTrunkTargetDirection(context, { type: "target", target })(posture(0), 0));
    const away: IAutoMovieVector3 = requireMotionValue(prepareHumanTrunkTargetDirection(context, { type: "target", target, away: true })(posture(0), 0));
    assert.ok(vclose(away, { x: -toward.x, y: -toward.y, z: -toward.z }, 1e-12));
  });
});
