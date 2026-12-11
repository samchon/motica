import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanProp, IAutoMovieQuaternion } from "@automovie/interface";

import type { HumanTetherPointReader } from "./HumanTetherPointReader";
import { prepareHumanTetherPoint } from "./prepareHumanTetherPoint";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareHumanTetherPoint", () => {
  const prop: IAutoMovieMotionHumanProp = {
    subject: "rod",
    fixed: true,
    frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    points: {},
    affordances: [
      {
        id: "tip",
        kind: "socket",
        frame: {
          translation: { x: 0, y: 0.5, z: 1 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
          scale: { x: 1, y: 1, z: 1 },
        },
        extent: null,
      },
    ],
  };

  test("transforms the named affordance translation into the prop's world frame", () => {
    const read: HumanTetherPointReader = requireMotionValue(prepareHumanTetherPoint(prop, "tip"));
    const h: number = Math.SQRT1_2;
    // Quarter turn about +Y maps (0, 0.5, 1) -> (1, 0.5, 0).
    const quarter: IAutoMovieQuaternion = { x: 0, y: h, z: 0, w: h };
    const world = read({ position: { x: 2, y: 1, z: -3 }, rotation: quarter });
    assert.ok(Math.abs(world.x - 3) < 1e-12);
    assert.ok(Math.abs(world.y - 1.5) < 1e-12);
    assert.ok(Math.abs(world.z + 3) < 1e-12);
  });

  test("refuses an undeclared affordance before sampling a frame", () => {
    const read: ReturnType<typeof prepareHumanTetherPoint> = prepareHumanTetherPoint(prop, "missing");
    assert.ok(!read.success);
    assert.equal(read.value, null);
    assert.equal(read.errors[0]?.axis, "tether");
    assert.equal(read.errors[0]?.value, "missing");
  });
});
