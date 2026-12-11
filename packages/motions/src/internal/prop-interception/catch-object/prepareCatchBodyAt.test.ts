import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanCatchObject,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";

import { prepareCatchBodyAt } from "./prepareCatchBodyAt";

const AHEAD: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };

describe("prepareCatchBodyAt", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");

  test("keeps the root's place and its heading, turned about the vertical only", () => {
    for (const [yaw, pitch, roll] of [
      [0, 0, 0],
      [90, 0, 0],
      [-35, 12, -8],
    ] as const) {
      const context = motionActionContext<IAutoMovieMotionHumanCatchObject.IParams>(
        body,
        {} as IAutoMovieMotionHumanCatchObject.IParams,
        {
          posture: {
            root: { x: 1, y: 0.95, z: -2 },
            yaw,
            pitch,
            roll,
            joints: {},
            limbs: {},
          },
        },
      );
      const root: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(context, { target: { type: "root" } })(0));
      const frame: IAutoMovieRigidTransform = prepareCatchBodyAt(context)(0);
      assert.deepEqual(frame.position, root.position, `place at yaw ${yaw}`);
      // A rotation about +y alone has no x or z part.
      assert.ok(Math.abs(frame.rotation.x) < 1e-12 && Math.abs(frame.rotation.z) < 1e-12, `vertical turn at yaw ${yaw}`);
      const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(root.rotation, AHEAD);
      const turned: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(frame.rotation, AHEAD);
      const heading: number = Math.atan2(forward.x, forward.z);
      assert.ok(Math.abs(Math.atan2(turned.x, turned.z) - heading) < 1e-9, `heading at yaw ${yaw}`);
      assert.ok(Math.abs(turned.y) < 1e-12, `level at yaw ${yaw}`);
    }
  });
});
