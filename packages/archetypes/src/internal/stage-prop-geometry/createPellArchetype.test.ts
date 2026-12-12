import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createPellArchetype } from "./createPellArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("faces the target out of the post's front at half its height and caps it at the top", (): void => {
  for (const seed of [0, 1, 2]) {
    const pell = requireArchetypeFixture(createPellArchetype({}, seed));
    const { height, diameter } = pell.dimensions;
    assert.ok(height !== undefined && diameter !== undefined);
    const target = pell.affordance("target");
    assert.deepEqual(target.frame.translation, { x: 0, y: height / 2, z: diameter / 2 });
    assert.ok(vclose(AutoMovieEngineQuaternion.rotateVector(target.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: 1 }, 1e-12));
    assert.equal(target.depth, height);
    assert.deepEqual(pell.affordance("top").frame.translation, { x: 0, y: height, z: 0 });
    assert.equal(pell.properties.mass, pell.dimensions.mass);
  }
});

test("runs the target's sites from the ground at v 0 to the top at v 1", (): void => {
  const pell = requireArchetypeFixture(createPellArchetype());
  const span: number = Math.abs(pell.site("target", 0.5, 1).translation.y - pell.site("target", 0.5, 0).translation.y);
  assert.ok(Math.abs(span - archetypeExtent(pell, "y").size) <= 1e-9, `${span}`);
});
