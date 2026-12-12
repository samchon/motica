import { qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { prepareHumanSeatNamedSupport } from "./prepareHumanSeatNamedSupport";

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };
const SCALE: IAutoMovieVector3 = { x: 1, y: 1, z: 1 };

const SEAT: IAutoMovieAffordance = {
  id: "saddle",
  kind: "seat",
  frame: { translation: { x: 0, y: 0.8, z: 0 }, rotation: IDENTITY, scale: SCALE },
  extent: null,
};

const HANDLE: IAutoMovieAffordance = {
  id: "gripLeft",
  kind: "bar",
  frame: { translation: { x: 0.3, y: 1.0, z: 0.4 }, rotation: IDENTITY, scale: SCALE },
  extent: null,
  aperture: 0.032,
};

describe("prepareHumanSeatNamedSupport", () => {
  test("admits unnamed sides, places named support and reports unknown ids", () => {
    assert.deepEqual(
      prepareHumanSeatNamedSupport([SEAT, HANDLE], SEAT, "handholds", "left", undefined),
      { success: true, value: null },
    );

    const bound = prepareHumanSeatNamedSupport(
      [SEAT, HANDLE],
      SEAT,
      "handholds",
      "left",
      "gripLeft",
    );
    assert.ok(bound.success && bound.value !== null);
    assert.equal(bound.value.id, "gripLeft");

    const turn90 = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(90);
    const world = bound.value.frame({ position: { x: 10, y: 0, z: 5 }, rotation: turn90 });
    // +90 deg yaw rotates (0.3, 1.0, 0.4) -> (0.4, 1.0, -0.3) + (10, 0, 5) = (10.4, 1.0, 4.7).
    assert.ok(vclose(world.position, { x: 10.4, y: 1.0, z: 4.7 }, 1e-12));
    assert.ok(qclose(world.rotation, turn90, 1e-12));
    assert.equal(world.aperture, 0.032);

    const missing = prepareHumanSeatNamedSupport([SEAT, HANDLE], SEAT, "footrests", "right", "missingPeg");
    assert.ok(!missing.success);
    assert.equal(missing.value, null);
    assert.equal(missing.errors[0]?.axis, "footrests");
    assert.equal(missing.errors[0]?.path, "footrests.right");
    assert.equal(missing.errors[0]?.value, "missingPeg");
  });
});
