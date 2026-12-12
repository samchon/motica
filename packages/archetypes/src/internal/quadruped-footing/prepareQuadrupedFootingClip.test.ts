import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRigidTransform } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import { frameQuadrupedFootingPlane } from "./frameQuadrupedFootingPlane";
import { prepareQuadrupedFootingClip } from "./prepareQuadrupedFootingClip";

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };

const LEVEL: AutoMovieArchetypeQuadrupedFooting.IPlane = {
  id: "bed",
  origin: { x: 0, y: 0, z: 0 },
  x: [-1, 1],
  z: [-1, 1],
  slope: { x: 0, z: 0 },
};

const BALL = {
  id: "ball",
  material: "footing",
  kind: "sphere" as const,
  radius: 0.25,
  transform: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
};

function clip(plane: AutoMovieArchetypeQuadrupedFooting.IPlane) {
  const prepared = prepareQuadrupedFootingClip(plane, frameQuadrupedFootingPlane(plane).frame);
  assert.ok(prepared.success, JSON.stringify(prepared));
  return prepared.value;
}

function at(x: number, y: number): IAutoMovieRigidTransform {
  return { position: { x, y, z: 0 }, rotation: IDENTITY };
}

describe("prepareQuadrupedFootingClip", (): void => {
  test("reads a solid's clearance above the patch, negative inside it", (): void => {
    const clearance = clip(LEVEL)(BALL);
    assert.ok(Math.abs(clearance(at(0, 0.5)) - 0.25) <= 1e-12);
    assert.ok(Math.abs(clearance(at(0, 0.2)) + 0.05) <= 1e-12);
  });

  test("reads a raised and a sloped patch along its own normal", (): void => {
    const raised = clip({ ...LEVEL, origin: { x: 0, y: 0.2, z: 0 } })(BALL);
    assert.ok(Math.abs(raised(at(0, 0.5)) - 0.05) <= 1e-12);
    // A rise of 0.5 per metre along X tilts the normal to (-0.5, 1, 0) / sqrt(1.25).
    const sloped = clip({ ...LEVEL, slope: { x: 0.5, z: 0 } })(BALL);
    assert.ok(Math.abs(sloped(at(0, 0.5)) - (0.5 / Math.sqrt(1.25) - 0.25)) <= 1e-12);
  });

  test("gives no contact beside the patch and none for a part without a solid", (): void => {
    assert.equal(clip(LEVEL)(BALL)(at(3, 0.5)), Infinity);
    assert.equal(clip(LEVEL)(undefined)(at(0, 0.5)), Infinity);
  });
});
