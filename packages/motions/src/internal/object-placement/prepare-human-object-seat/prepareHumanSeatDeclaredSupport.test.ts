import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { prepareHumanSeatDeclaredSupport } from "./prepareHumanSeatDeclaredSupport";

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };
const SCALE: IAutoMovieVector3 = { x: 1, y: 1, z: 1 };

function peg(id: string, x: number): IAutoMovieAffordance {
  return {
    id,
    kind: "surface",
    frame: { translation: { x, y: 0.2, z: 0.1 }, rotation: IDENTITY, scale: SCALE },
    extent: null,
  };
}

describe("prepareHumanSeatDeclaredSupport", () => {
  test("places declared bilateral seat supports in world space and leaves unnamed sides absent", () => {
    const seat: IAutoMovieAffordance = {
      id: "seat",
      kind: "seat",
      frame: { translation: { x: 0, y: 0.6, z: 0 }, rotation: IDENTITY, scale: SCALE },
      extent: null,
      footrests: { left: "pegL" },
    };
    const read = prepareHumanSeatDeclaredSupport(
      [seat, peg("pegL", 0.2), peg("pegR", -0.2)],
      seat,
      "footrests",
    );
    assert.ok(read.success);
    const turn180 = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(180);
    const placed = read.value({ position: { x: 1, y: 0, z: 2 }, rotation: turn180 });

    assert.deepEqual(placed.ids, { left: "pegL" });
    assert.equal(placed.at.right, undefined);
    // 180 deg yaw maps (0.2, 0.2, 0.1) -> (-0.2, 0.2, -0.1) + (1, 0, 2) = (0.8, 0.2, 1.9).
    assert.ok(vclose(placed.at.left!, { x: 0.8, y: 0.2, z: 1.9 }, 1e-12));

    const missing = prepareHumanSeatDeclaredSupport(
      [seat],
      { ...seat, handholds: { left: "missingLeft", right: "ghostBar" } },
      "handholds",
    );
    assert.ok(!missing.success);
    assert.equal(missing.value, null);
    assert.deepEqual(missing.errors.map((error) => error.path), ["handholds.left", "handholds.right"]);
    assert.deepEqual(missing.errors.map((error) => error.value), ["missingLeft", "ghostBar"]);
  });
});
