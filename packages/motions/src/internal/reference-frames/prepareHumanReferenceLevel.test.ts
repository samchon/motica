import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanReferenceLevel } from "./prepareHumanReferenceLevel";

/** A world frame turned about +X by `degrees`. */
const tilted = (degrees: number) => {
  const half: number = (degrees * Math.PI) / 360;
  return {
    type: "world" as const,
    transform: { position: { x: 0, y: 0, z: 0 }, rotation: { x: Math.sin(half), y: 0, z: 0, w: Math.cos(half) } },
  };
};
const level = (degrees: number): boolean =>
  requireMotionValue(prepareHumanReferenceLevel({} as IAutoMovieMotionHumanActionContext, { target: tilted(degrees) })(0));

describe("prepareHumanReferenceLevel", () => {
  test("accepts an upright frame and one tilted within the film's half-degree refinement", () => {
    assert.equal(level(0), true);
    assert.equal(level(0.4), true);
    assert.equal(level(-0.4), true);
  });

  test("refuses a frame tilted past the refinement angle, and one on its side or upside down", () => {
    assert.equal(level(0.6), false);
    assert.equal(level(90), false);
    assert.equal(level(180), false);
  });
});
