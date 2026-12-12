import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createWaterPoloBallArchetype } from "./createWaterPoloBallArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createWaterPoloBallArchetype", (): void => {
  test("draws the ball's circumference across the rule's 68 to 71 cm, 400 to 450 g", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        { name: "circumference", minimum: 0.68, maximum: 0.71, source: "water polo rules", measure: (s: number): number => Math.PI * archetypeExtent(requireArchetypeFixture(createWaterPoloBallArchetype({}, s)), "x").size },
      ]),
      [],
    );
    for (let seed: number = 0; seed < 20; ++seed) {
      const mass: number = requireArchetypeFixture(createWaterPoloBallArchetype({}, seed)).body.mass;
      assert(mass >= 0.4 && mass <= 0.45, `seed ${seed} mass ${mass}`);
    }
  });

  test("floats centred on the origin, held round its centre, its top a radius up", (): void => {
    const ball = requireArchetypeFixture(createWaterPoloBallArchetype({ circumference: 0.7 }, 1));
    const radius: number = 0.7 / (2 * Math.PI);
    assert(Math.abs(archetypeExtent(ball, "y").low + radius) <= 1e-12, "centred");
    const grip = ball.affordance("grip");
    assert.deepEqual(grip.frame.translation, { x: 0, y: 0, z: 0 });
    assert.equal(grip.aperture, 2 * radius);
    assert.deepEqual(ball.affordance("top").frame.translation, { x: 0, y: radius, z: 0 });
  });
});
