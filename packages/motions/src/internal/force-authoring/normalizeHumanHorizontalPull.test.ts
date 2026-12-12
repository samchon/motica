import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";


import { normalizeHumanHorizontalPull } from "./normalizeHumanHorizontalPull";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";

describe("normalizeHumanHorizontalPull", () => {
  test("drops the vertical part and scales the floor part to unit length", () => {
    const pull: IAutoMovieVector3 = requireMotionValue(normalizeHumanHorizontalPull({ x: 3, y: 9, z: -4 }));
    assert.equal(pull.y, 0);
    assert.ok(nclose(pull.x, 0.6) && nclose(pull.z, -0.8), `${pull.x}, ${pull.z}`);
  });

  test("keeps a unit floor direction and its heading for any length", () => {
    for (const scale of [1e-3, 1, 250]) {
      const pull: IAutoMovieVector3 = requireMotionValue(normalizeHumanHorizontalPull({ x: scale, y: 0, z: scale }));
      assert.ok(nclose(Math.hypot(pull.x, pull.z), 1));
      assert.ok(nclose(pull.x, pull.z));
    }
  });

  test("refuses a direction with no horizontal part", () => {
    for (const direction of [{ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 0 }]) {
      const error: ReturnType<typeof readMotionFinding> =
        readMotionFinding(normalizeHumanHorizontalPull(direction));
      assert.equal(error.kind, "parameter");
      assert.equal(error.axis, "direction");
    }
  });
});
