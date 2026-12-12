import { qclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanWarpEffectorTurn } from "./prepareHumanWarpEffectorTurn";

describe("prepareHumanWarpEffectorTurn", () => {
  test("returns identity for world frame and measures root or shoulder girdle rotation relative to the landing second", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    function postureAt(t: number): IAutoMovieMotionHumanPosture {
      return {
      ...context.entry.posture,
      yaw: 20 + 60 * t,
      joints: {
        ...context.entry.posture.joints,
        chest: [0, 0, 30 * t],
      },
      };
    }

    const worldTurn: (posture: IAutoMovieMotionHumanPosture) => IAutoMovieQuaternion =
      prepareHumanWarpEffectorTurn(context, "world", "right", postureAt(0.5));
    assert.ok(qclose(worldTurn(postureAt(0)), { x: 0, y: 0, z: 0, w: 1 }, 1e-12));
    assert.ok(qclose(worldTurn(postureAt(1)), { x: 0, y: 0, z: 0, w: 1 }, 1e-12));

    const rootTurn: (posture: IAutoMovieMotionHumanPosture) => IAutoMovieQuaternion =
      prepareHumanWarpEffectorTurn(context, "root", "right", postureAt(0.5));
    assert.ok(qclose(rootTurn(postureAt(0.5)), { x: 0, y: 0, z: 0, w: 1 }, 1e-12));
    assert.ok(
      qclose(
        rootTurn(postureAt(1.0)),
        AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(30),
        1e-9,
      ),
    );

    const shoulderTurn: (posture: IAutoMovieMotionHumanPosture) => IAutoMovieQuaternion =
      prepareHumanWarpEffectorTurn(
        context,
        "shoulder",
        "right",
        postureAt(0.5),
      );
    assert.ok(qclose(shoulderTurn(postureAt(0.5)), { x: 0, y: 0, z: 0, w: 1 }, 1e-12));
    const moved: IAutoMovieQuaternion = shoulderTurn(postureAt(1.0));
    assert.ok(Math.abs(moved.w - 1) > 0.02);
  });
});
