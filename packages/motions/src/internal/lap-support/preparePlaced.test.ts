import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPosture,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { ILap } from "./ILap";
import { preparePlaced } from "./preparePlaced";

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };
const TURN_90 = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(90);

describe("preparePlaced", () => {
  const start: IAutoMovieRigidTransform = {
    position: { x: 0, y: 0.5, z: 0 },
    rotation: IDENTITY,
  };
  const source: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: 0.6, z: 0.2 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {
      leftLeg: {
        point: { x: 0.1, y: 0.08, z: 0.3 },
        bend: { x: 0.1, y: 0.5, z: 0.6 },
        rotation: IDENTITY,
        planted: true,
      },
      rightLeg: {
        point: { x: -0.1, y: 0.15, z: 0.3 },
        bend: { x: -0.1, y: 0.5, z: 0.6 },
        rotation: IDENTITY,
      },
    },
  };

  test("ramps lap carriage by entered second, ramps lift correction by full second, and preserves planted legs", () => {
    const placed = preparePlaced(start, 1, 2);
    const movedLap: ILap = {
      bones: [],
      drop: 0,
      frame: {
        position: { x: 1, y: 0.5, z: 0 },
        rotation: TURN_90,
      },
    };

    const atStart = placed(source, 0, movedLap, 0.08);
    assert.ok(vclose(atStart.root, source.root, 1e-12));

    // At t = 1 (entered = 1, full = 2): lap carriage is 100% applied; lift share(0.5) = 0.5 -> +0.04 m.
    const atEntered = placed(source, 1, movedLap, 0.08);
    assert.ok(nclose(atEntered.yaw, 90, 1e-9));
    assert.ok(nclose(atEntered.root.x, 1.2, 1e-9));
    assert.ok(nclose(atEntered.root.y, 0.64, 1e-9));
    assert.ok(nclose(atEntered.root.z, 0, 1e-9));
    // Planted left leg keeps its world floor plant; unplanted right leg is carried with the lap.
    assert.deepEqual(atEntered.limbs.leftLeg, source.limbs.leftLeg);
    assert.ok(!vclose(atEntered.limbs.rightLeg!.point, source.limbs.rightLeg!.point, 0.05));

    const atFull = placed(source, 2, movedLap, 0.08);
    assert.ok(nclose(atFull.root.y, 0.68, 1e-9));
  });
});
