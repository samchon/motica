import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type {
  IAutoMovieVector3,
  IAutoMovieMotionHumanObstacle,
  IAutoMovieMotionObstacleAperture,
} from "@automovie/interface";

import { prepareHumanTravelDoorWay } from "./prepareHumanTravelDoorWay";
import type { IHumanTravelDoorWayWay } from "./IHumanTravelDoorWayWay";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { vclose } from "@automovie/config";

const DOOR: IAutoMovieMotionObstacleAperture = {
  id: "door",
  at: { x: 10, y: 0.3, z: 3 },
  across: { x: 0, y: 0, z: 1 },
  width: 0.9,
  height: 2,
};
const WALL: IAutoMovieMotionHumanObstacle = {
  subject: "hall",
  footprint: [
    { x: 9.9, y: 0, z: 0 },
    { x: 10.1, y: 0, z: 0 },
    { x: 10.1, y: 0, z: 7 },
    { x: 9.9, y: 0, z: 7 },
  ],
  bottom: 0,
  top: 2.5,
  apertures: [DOOR],
};

describe("doorway crossing", (): void => {
  it("points away from either side of the same opening", (): void => {
    const read: (here: IAutoMovieVector3) => IHumanTravelDoorWayWay = requireMotionValue(
      prepareHumanTravelDoorWay([WALL], { through: "hall" }, 0),
    );
    const fromEast: IHumanTravelDoorWayWay = read({ x: 12, y: 0, z: 3 });
    const fromWest: IHumanTravelDoorWayWay = read({ x: 7, y: 0, z: 3 });
    assert.equal(fromEast.opening, DOOR);
    assert.equal(fromEast.out.x, -1);
    assert.equal(fromWest.out.x, 1);
    assert.ok(vclose(fromEast.along(1.5), { x: 8.5, y: 0, z: 3 }, 0));
    assert.ok(vclose(fromWest.along(1.5), { x: 11.5, y: 0, z: 3 }, 0));
  });

  it("lists authored alternatives when there is no unique opening", (): void => {
    const entry: IAutoMovieMotionHumanObstacle = {
      ...WALL,
      apertures: [DOOR, { ...DOOR, id: "arch" }],
    };
    const missing: ReturnType<typeof prepareHumanTravelDoorWay> =
      prepareHumanTravelDoorWay([entry], { through: "hall" }, 3);
    assert.ok(!missing.success);
    assert.equal(missing.value, null);
    assert.equal(missing.errors[0]?.kind, "affordance");
    assert.equal(missing.errors[0]?.path, "aperture");
    assert.equal(missing.errors[0]?.value, null);
    assert.equal(missing.errors[0]?.location?.filmTime, 3);
    assert.deepEqual(missing.errors[0]?.feasible, { kind: "alternatives", values: ["door", "arch"] });
    const read: (here: IAutoMovieVector3) => IHumanTravelDoorWayWay = requireMotionValue(prepareHumanTravelDoorWay([entry], {
      through: "hall",
      aperture: "arch",
    }, 3));
    assert.equal(read({ x: 12, y: 0, z: 3 }).opening.id, "arch");
  });
});
