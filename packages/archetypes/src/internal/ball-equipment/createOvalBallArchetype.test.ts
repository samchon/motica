import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createOvalBallArchetype } from "./createOvalBallArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;

describe("createOvalBallArchetype", (): void => {
  test("draws each oval ball's length and girth across its rule, a rugby ball by default", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        // World Rugby Law 2: 280 to 300 mm long, 580 to 620 mm round its width.
        { name: "rugby length", minimum: 0.28, maximum: 0.3, source: "World Rugby Law 2", measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createOvalBallArchetype({}, s)), "x").size },
        { name: "rugby girth", minimum: 0.58, maximum: 0.62, source: "World Rugby Law 2", measure: (s: number): number => Math.PI * archetypeExtent(requireArchetypeFixture(createOvalBallArchetype({}, s)), "y").size },
        // NFL: 11 to 11.25 in long, 21 to 21.25 in round its width.
        { name: "football length", minimum: 11 * INCH, maximum: 11.25 * INCH, source: "NFL", measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createOvalBallArchetype({ kind: "americanFootball" }, s)), "x").size },
        { name: "football girth", minimum: 21 * INCH, maximum: 21.25 * INCH, source: "NFL", measure: (s: number): number => Math.PI * archetypeExtent(requireArchetypeFixture(createOvalBallArchetype({ kind: "americanFootball" }, s)), "z").size },
      ]),
      [],
    );
  });

  test("lies on the ground along X, centred, held round its middle", (): void => {
    const ball = requireArchetypeFixture(createOvalBallArchetype({ kind: "rugby", length: 0.29, diameter: 0.19 }, 1));
    assert(Math.abs(archetypeExtent(ball, "y").low) <= 1e-12, "on the ground");
    assert(Math.abs(archetypeExtent(ball, "x").low + archetypeExtent(ball, "x").high) <= 1e-12, "centred");
    assert.deepEqual(ball.affordance("grip").frame.translation, { x: 0, y: 0.095, z: 0 });
    assert.deepEqual(ball.affordance("top").frame.translation, { x: 0, y: 0.19, z: 0 });
  });

  test("sounds soft", (): void => {
    assert.equal(requireArchetypeFixture(createOvalBallArchetype({}, 1)).acoustic, "soft");
  });
});
