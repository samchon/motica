import assert from "node:assert/strict";
import { test } from "vitest";
import { createStageSlingArchetype } from "./createStageSlingArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function figure(dimensions: Readonly<Partial<Record<string, number>>>, name: string): number {
  const value: number | undefined = dimensions[name];
  assert(value !== undefined, name);
  return value;
}

test("builds the drawn sling at its drawn weight under its scene id", (): void => {
  for (const seed of [0, 1, 2]) {
    const sling = requireArchetypeFixture(createStageSlingArchetype({ id: "camp/sling" }, seed));
    assert.ok(Math.abs(sling.body.mass - figure(sling.dimensions, "mass")) <= 1e-12, `mass ${seed}`);
    assert.equal(sling.id, "camp/sling");
    assert.equal(sling.name, "sling");
  }
  // Finney's sling: 1.78 m long with a 4 cm wide pouch.
  const sling = requireArchetypeFixture(createStageSlingArchetype({}, 1));
  assert.equal(figure(sling.dimensions, "length"), 1.78);
  assert.equal(figure(sling.dimensions, "pouchWidth"), 0.04);
});
