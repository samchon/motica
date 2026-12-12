import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createShotArchetype } from "./createShotArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** World Athletics Technical Rule 33.5: each shot's diameter band, metres, and its admission mass, kilograms. */
const RULE = {
  men: { diameter: [0.11, 0.13], mass: 7.26 },
  women: { diameter: [0.095, 0.11], mass: 4 },
} satisfies Record<string, { diameter: [number, number]; mass: number }>;

describe("createShotArchetype", (): void => {
  test("draws each shot's diameter across the rule's band, measured on the ball", (): void => {
    assert.deepEqual(
      archetypeBandSweep(
        (["men", "women"] satisfies ("men" | "women")[]).map((kind) => ({
          name: `${kind}'s shot diameter`,
          minimum: RULE[kind].diameter[0],
          maximum: RULE[kind].diameter[1],
          source: "World Athletics Technical Rule 33.5",
          measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createShotArchetype({ kind }, s)), "x").size,
        })),
      ),
      [],
    );
  });

  test("weighs each shot at the rule's admission mass", (): void => {
    for (const kind of ["men", "women"] satisfies ("men" | "women")[])
      for (const seed of [0, 1, 2]) assert.equal(requireArchetypeFixture(createShotArchetype({ kind }, seed)).body.mass, RULE[kind].mass);
    assertArchetypeRefused(createShotArchetype({ kind: "women", mass: 7.26 }, 1));
  });

  test("rests the ball on the floor and grips it at its centre, the hand spanning it", (): void => {
    const shot = requireArchetypeFixture(createShotArchetype({ kind: "men" }, 5));
    const y = archetypeExtent(shot, "y");
    assert(Math.abs(y.low) <= 1e-12);
    const grip = shot.affordance("grip");
    assert.deepEqual(grip.frame.translation, { x: 0, y: y.size / 2, z: 0 });
    assert.equal(grip.aperture, y.size);
    assert.equal(grip.grip, "power");
    assert.equal(grip.symmetry, "round");
  });

  test("names the shot for its competition and casts it in iron", (): void => {
    const shot = requireArchetypeFixture(createShotArchetype({ kind: "women", id: "shot-2" }, 1));
    assert.equal(shot.name, "women's shot");
    assert.equal(shot.id, "shot-2");
    assert.equal(shot.physicalMaterial, "iron");
  });
});
