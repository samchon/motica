import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { wardrobeCollar } from "./wardrobeCollar";

/** Rounding of a rigidly placed frame. */
const EPSILON: number = 1e-9;

describe("wardrobeCollar", () => {
  test("moves with the wearer's floor point", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const home: IAutoMovieRigidTransform = requireMotionValue(wardrobeCollar(motionActionContext(body, {})));
    const shift: IAutoMovieVector3 = { x: 2, y: 0, z: -3 };
    const moved: IAutoMovieRigidTransform = requireMotionValue(wardrobeCollar(
      motionActionContext(body, {}, { at: shift }),
    ));
    assert.ok(vclose(moved.position, AutoMovieEngineVector3.add(home.position, shift), EPSILON));
    assert.ok(qclose(moved.rotation, home.rotation, EPSILON));
  });

  test("turns with the wearer's heading about the floor point", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const home: IAutoMovieRigidTransform = requireMotionValue(wardrobeCollar(motionActionContext(body, {})));
    for (const yaw of [90, -135]) {
      const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({
        x: 0,
        y: 1,
        z: 0,
      })(yaw);
      const turned: IAutoMovieRigidTransform = requireMotionValue(wardrobeCollar(
        motionActionContext(body, {}, { yaw }),
      ));
      assert.ok(
        vclose(turned.position, AutoMovieEngineQuaternion.rotateVector(turn, home.position), EPSILON),
      );
      assert.ok(
        qclose(turned.rotation, AutoMovieEngineQuaternion.multiply(turn, home.rotation), EPSILON),
      );
    }
  });
});
