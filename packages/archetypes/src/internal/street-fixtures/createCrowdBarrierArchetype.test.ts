import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieModelPart } from "@automovie/interface";

import { createCrowdBarrierArchetype } from "./createCrowdBarrierArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const ROUNDING: number = 1e-12;

function x(part: IAutoMovieModelPart): number {
  assert.ok(part.transform !== null, part.id);
  return part.transform.translation.x;
}

test("spaces the pickets evenly between the posts, as many as fit the spacing less one", (): void => {
  const barrier = requireArchetypeFixture(createCrowdBarrierArchetype({}, 9));
  const { length, tube, spacing } = barrier.dimensions;
  assert.ok(length !== undefined && tube !== undefined && spacing !== undefined);
  const span: number = length - 2 * tube;
  const count: number = Math.floor(span / spacing) - 1;
  const pickets = barrier.parts.filter(({ id }) => id.startsWith("picket-"));
  assert.equal(pickets.length, count);
  pickets.forEach((picket, index): void => {
    assert.ok(Math.abs(x(picket) - (-span / 2 + (span * (index + 1)) / (count + 1))) <= ROUNDING, picket.id);
  });
});

test("grips the top rail along its length between the posts, its centre a tube's radius under the top", (): void => {
  const barrier = requireArchetypeFixture(createCrowdBarrierArchetype({}, 9));
  const { length, height, tube } = barrier.dimensions;
  assert.ok(length !== undefined && height !== undefined && tube !== undefined);
  const rail = barrier.affordances.find(({ id }) => id === "rail");
  assert.ok(rail !== undefined && rail.kind === "bar");
  assert.ok(Math.abs(rail.frame.translation.y - (height - tube / 2)) <= ROUNDING);
  assert.equal(rail.aperture, tube);
  assert.ok(Math.abs((rail.length ?? NaN) - (length - 2 * tube)) <= ROUNDING);
  const posts = barrier.parts.filter(({ id }) => id.startsWith("post-")).map(x);
  assert.deepEqual(posts.map((at) => Math.sign(at)), [1, -1]);
  for (const at of posts) assert.ok(Math.abs(Math.abs(at) - (length / 2 - tube / 2)) <= ROUNDING);
});
