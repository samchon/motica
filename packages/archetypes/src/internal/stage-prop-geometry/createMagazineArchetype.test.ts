import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";

import { createMagazineArchetype } from "./createMagazineArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("adds the read cartridges' mass to a loaded magazine and nothing to an empty one", (): void => {
  for (const [kind, rounds] of [["pistol", 0.237], ["rifle", 0.357]] satisfies ["pistol" | "rifle", number][])
    for (const seed of [1, 2]) {
      const empty = requireArchetypeFixture(createMagazineArchetype({ kind }, seed));
      const loaded = requireArchetypeFixture(createMagazineArchetype({ kind, loaded: true }, seed));
      assert.equal(empty.properties.mass, empty.dimensions.mass);
      assert.ok(Math.abs(loaded.properties.mass - empty.properties.mass - rounds) <= 1e-15, `${kind} ${seed}`);
    }
});

test("stands the body on its base with the feed lips at the top", (): void => {
  const magazine = requireArchetypeFixture(createMagazineArchetype({ kind: "rifle" }, 3));
  const { length, width } = magazine.dimensions;
  assert.ok(length !== undefined && width !== undefined);
  assert.deepEqual(magazine.affordance("feed").frame.translation, { x: 0, y: length, z: 0 });
  const base = magazine.affordance("base");
  assert.deepEqual(base.frame.translation, { x: 0, y: 0, z: 0 });
  assert.ok(vclose(AutoMovieEngineQuaternion.rotateVector(base.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: -1, z: 0 }, 1e-12));
  const grip = magazine.affordance("grip");
  assert.equal(grip.frame.translation.y, length / 2);
  assert.equal(grip.aperture, width);
});
