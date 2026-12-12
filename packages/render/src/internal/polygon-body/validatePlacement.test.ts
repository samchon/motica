import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieHumanBonePlacement } from "@automovie/interface";

import { validatePlacement } from "./validatePlacement";

function placement(rotation: unknown, position: unknown = { x: 0, y: 1, z: 0 }): IAutoMovieHumanBonePlacement {
  return JSON.parse(JSON.stringify({ bone: "hips", position, rotation }));
}

describe("validatePlacement", (): void => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };

  test("admits named components using the squared unit-length tolerance", (): void => {
    validatePlacement(placement(identity));
    validatePlacement(placement({ x: 0.5, y: 0.5, z: 0.5, w: 0.5 }));
    validatePlacement(placement({ ...identity, w: Math.sqrt(1 + 9e-7) }));
  });

  test("refuses a quaternion off unit length beyond the tolerance", (): void => {
    for (const rotation of [
      { ...identity, w: Math.sqrt(1 + 2e-6) },
      { ...identity, w: 0 },
      { x: 1, y: 1, z: 0, w: 0 },
    ])
      assert.throws(() => validatePlacement(placement(rotation)), /Invalid or duplicate polygon placement: hips/);
  });

  test("refuses a placement whose named components are absent", (): void => {
    assert.throws(() => validatePlacement(placement(identity, { x: 0, y: 1 })), /hips/);
    assert.throws(() => validatePlacement(placement({ x: 0, y: 0, z: 0 })), /hips/);
    assert.throws(() => validatePlacement(placement([0, 0, 0, 1])), /hips/);
  });
});
