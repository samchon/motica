import assert from "node:assert/strict";
import { test } from "vitest";
import { createSeesawArchetype } from "./createSeesawArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("raises the post to the drawn pivot and spans the ground contact over the drawn length", (): void => {
  for (const seed of [1, 2, 3]) {
    const seesaw = requireArchetypeFixture(createSeesawArchetype({}, seed));
    const { pivot, length } = seesaw.dimensions;
    assert.ok(pivot !== undefined && length !== undefined);
    const post = seesaw.parts.find(({ id }) => id === "post");
    assert.ok(post?.transform && post.geometry.type === "primitive" && post.geometry.shape.type === "box");
    assert.equal(post.geometry.shape.height, pivot);
    assert.equal(post.transform.translation.y, pivot / 2);
    assert.equal(seesaw.affordance("ground").depth, length);
  }
});

test("keeps an authored pivot and length", (): void => {
  const fixed = requireArchetypeFixture(createSeesawArchetype({}, 1));
  const { pivot, length } = fixed.dimensions;
  assert.ok(pivot !== undefined && length !== undefined);
  assert.deepEqual(requireArchetypeFixture(createSeesawArchetype({ pivot, length }, 2)).dimensions.pivot, pivot);
});
