import assert from "node:assert/strict";
import { test } from "vitest";
import type { AutoMovieArchetypeRange } from "../../architecture/AutoMovieArchetypeRange";
import { createRangeArchetype } from "./createRangeArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("draws a 0.6 m cube-fronted range 0.85 to 0.92 m tall", (): void => {
  for (const seed of [0, 1, 2]) {
    const range = requireArchetypeFixture(createRangeArchetype({}, seed));
    const height: number | undefined = range.dimensions.height;
    assert.ok(height !== undefined && height >= 0.85 && height <= 0.92, `${height}`);
    assert.deepEqual([range.dimensions.width, range.dimensions.depth], [0.6, 0.6]);
  }
});

test("keeps a fixed height and offers its top and four pan landing zones at the cooktop", (): void => {
  const range = requireArchetypeFixture(createRangeArchetype({ height: 0.9 }));
  assert.equal(range.dimensions.height, 0.9);
  assert.equal(range.affordance("top").frame.translation.y, 0.9);
  const zones: readonly AutoMovieArchetypeRange.Affordance[] = ["zone1", "zone2", "zone3", "zone4"];
  for (const zone of zones) {
    const landing = range.affordance(zone);
    assert.equal(landing.kind, "stack-top", zone);
    assert.equal(landing.frame.translation.y, 0.9, zone);
  }
});
