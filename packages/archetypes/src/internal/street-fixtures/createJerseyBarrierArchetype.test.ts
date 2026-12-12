import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieResult, IAutoMovieModelPart } from "@automovie/interface";

import { createJerseyBarrierArchetype } from "./createJerseyBarrierArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const ROUNDING: number = 1e-12;

interface IBarrierSection {
  part: IAutoMovieModelPart;
  height: number;
  depth: number;
  bottom: number;
  top: number;
}

function box(barrier: Extract<ReturnType<typeof createJerseyBarrierArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"], id: string): IBarrierSection {
  const part = barrier.parts.find((candidate) => candidate.id === id);
  assert.ok(part?.geometry.type === "primitive" && part.geometry.shape.type === "box" && part.transform !== null, id);
  const { height, depth } = part.geometry.shape;
  const y: number = part.transform.translation.y;
  return { part, height, depth, bottom: y - height / 2, top: y + height / 2 };
}

test("stacks the curb, the 55-degree lower face and the upper face from the ground to the barrier's height", (): void => {
  const barrier = requireArchetypeFixture(createJerseyBarrierArchetype({}, 4));
  const { height, width, lowerFace, top } = barrier.dimensions;
  assert.ok(height !== undefined && width !== undefined && lowerFace !== undefined && top !== undefined);
  const curb = box(barrier, "curb");
  const lower = box(barrier, "lower");
  const upper = box(barrier, "upper");
  assert.ok(Math.abs(curb.bottom) <= ROUNDING);
  assert.ok(Math.abs(lower.bottom - curb.top) <= ROUNDING && Math.abs(upper.bottom - lower.top) <= ROUNDING);
  assert.ok(Math.abs(upper.top - height) <= ROUNDING);
  // The lower face narrows the base by its rise over tan 55 degrees on each side; its box takes the mean depth.
  const middle: number = width - (2 * lowerFace) / Math.tan((55 * Math.PI) / 180);
  assert.ok(Math.abs(lower.depth - (width + middle) / 2) <= ROUNDING);
  assert.equal(curb.depth, width);
  assert.equal(upper.depth, top);
});

test("stands on the top face along the barrier and weighs its mass per metre over its length", (): void => {
  const barrier = requireArchetypeFixture(createJerseyBarrierArchetype({}, 4));
  const { height, width, length, top, massPerMetre } = barrier.dimensions;
  assert.ok(height !== undefined && width !== undefined && length !== undefined && top !== undefined && massPerMetre !== undefined);
  const surface = barrier.affordances.find(({ id }) => id === "top");
  assert.ok(surface !== undefined);
  assert.ok(Math.abs(surface.frame.translation.y - height) <= ROUNDING && Math.abs(surface.frame.translation.z - width / 2) <= ROUNDING);
  assert.equal(surface.width, length);
  assert.equal(surface.depth, top);
  assert.ok(Math.abs((barrier.body?.mass ?? NaN) - massPerMetre * length) <= ROUNDING * massPerMetre * length);
});
