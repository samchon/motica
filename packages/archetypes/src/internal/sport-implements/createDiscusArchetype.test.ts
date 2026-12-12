import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createDiscusArchetype } from "./createDiscusArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** World Athletics Technical Rule 34.2: each discus's diameter and centre thickness, metres, and admission mass, kilograms. */
const RULE = {
  men: { diameter: [0.219, 0.221], thickness: [0.044, 0.046], mass: 2 },
  women: { diameter: [0.18, 0.182], thickness: [0.037, 0.039], mass: 1 },
} satisfies Record<string, Record<string, number | [number, number]>>;

describe("createDiscusArchetype", (): void => {
  test("draws each discus's diameter and centre thickness across the rule's bands", (): void => {
    assert.deepEqual(
      archetypeBandSweep(
        (["men", "women"] satisfies ("men" | "women")[]).flatMap((kind) => [
          {
            name: `${kind}'s discus diameter`,
            minimum: RULE[kind].diameter[0],
            maximum: RULE[kind].diameter[1],
            source: "World Athletics Technical Rule 34.2",
            measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createDiscusArchetype({ kind }, s)), "x").size,
          },
          {
            name: `${kind}'s discus thickness`,
            minimum: RULE[kind].thickness[0],
            maximum: RULE[kind].thickness[1],
            source: "World Athletics Technical Rule 34.2",
            measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createDiscusArchetype({ kind }, s)), "y").size,
          },
        ]),
      ),
      [],
    );
  });

  test("weighs each discus at the rule's admission mass and refuses another", (): void => {
    for (const kind of ["men", "women"] satisfies ("men" | "women")[]) assert.equal(requireArchetypeFixture(createDiscusArchetype({ kind }, 3)).body.mass, RULE[kind].mass);
    assertArchetypeRefused(createDiscusArchetype({ kind: "men", mass: 1 }, 1));
  });

  test("lays the discus flat on the floor and hooks the grip through its middle", (): void => {
    const discus = requireArchetypeFixture(createDiscusArchetype({ kind: "men" }, 4));
    const y = archetypeExtent(discus, "y");
    assert(Math.abs(y.low) <= 1e-12);
    const grip = discus.affordance("grip");
    assert.deepEqual(grip.frame.translation, { x: 0, y: y.size / 2, z: 0 });
    assert(grip.aperture !== undefined && Math.abs(grip.aperture - y.size) <= 1e-12);
    assert.equal(grip.grip, "hook");
  });

  test("puts the rim ledge on the disc's top edge toward +Z", (): void => {
    const discus = requireArchetypeFixture(createDiscusArchetype({ kind: "women" }, 4));
    const rim = discus.affordance("rim").frame.translation;
    assert(Math.abs(rim.y - archetypeExtent(discus, "y").high) <= 1e-12);
    assert(Math.abs(rim.z - archetypeExtent(discus, "z").high) <= 1e-12);
    assert.equal(rim.x, 0);
  });
});
