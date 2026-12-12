import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createRhythmicBallArchetype } from "./createRhythmicBallArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("createRhythmicBallArchetype", (): void => {
  test("draws the ball's diameter across the RG 4 norm of 18 to 20 cm, at least 400 g", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        { name: "ball diameter", minimum: 0.18, maximum: 0.2, source: "World Gymnastics RG 4", measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createRhythmicBallArchetype({}, s)), "x").size },
      ]),
      [],
    );
    for (let seed: number = 0; seed < 20; ++seed) assert(requireArchetypeFixture(createRhythmicBallArchetype({}, seed)).body.mass >= 0.4, `seed ${seed} mass`);
  });

  test("rests on the floor, held round its centre, the palm under it", (): void => {
    const ball = requireArchetypeFixture(createRhythmicBallArchetype({ diameter: 0.19 }, 1));
    assert(Math.abs(archetypeExtent(ball, "y").low) <= 1e-12, "on the floor");
    const grip = ball.affordance("grip");
    assert.deepEqual(grip.frame.translation, { x: 0, y: 0.095, z: 0 });
    assert.equal(grip.aperture, 0.19);
    assert.deepEqual(ball.affordance("palm").frame.translation, { x: 0, y: 0, z: 0 });
  });

  test("refuses a diameter off the norm", (): void => {
    assertArchetypeRefused(createRhythmicBallArchetype({ diameter: 0.22 }, 1));
  });
});
