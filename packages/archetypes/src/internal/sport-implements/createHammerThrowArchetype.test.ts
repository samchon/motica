import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createHammerThrowArchetype } from "./createHammerThrowArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** World Athletics Technical Rules 36.6 and 36.8: the length from the handle's inside, the head's diameter band, metres; admission mass, kilograms. */
const RULE = {
  men: { length: 1.215, diameter: [0.11, 0.13], mass: 7.26 },
  women: { length: 1.195, diameter: [0.095, 0.11], mass: 4 },
} satisfies Record<string, Record<string, number | [number, number]>>;
/** The rule's least wire diameter, metres. */
const WIRE: number = 0.003;
const KINDS = ["men", "women"] satisfies ("men" | "women")[];

describe("createHammerThrowArchetype", (): void => {
  test("draws the head's diameter across the rule's band", (): void => {
    assert.deepEqual(
      archetypeBandSweep(
        KINDS.map((kind) => ({
          name: `${kind}'s hammer head diameter`,
          minimum: RULE[kind].diameter[0],
          maximum: RULE[kind].diameter[1],
          source: "World Athletics Technical Rule 36.8",
          measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createHammerThrowArchetype({ kind }, s)), "x", ["head"]).size,
        })),
      ),
      [],
    );
  });

  test("measures the rule's length from the handle's inside to the head's far end", (): void => {
    for (const kind of KINDS) {
      const hammer = requireArchetypeFixture(createHammerThrowArchetype({ kind }, 6));
      const far: number = archetypeExtent(hammer, "y", ["head"]).low;
      const inside: number = archetypeExtent(hammer, "y", ["handle"]).low;
      assert(Math.abs(inside - far - RULE[kind].length) <= 1e-12, kind);
    }
  });

  test("runs the wire unbroken from the head's top to the handle's inside, at least the rule's gauge", (): void => {
    const hammer = requireArchetypeFixture(createHammerThrowArchetype({ kind: "men" }, 6));
    const wire = archetypeExtent(hammer, "y", ["wire"]);
    assert(Math.abs(wire.low - archetypeExtent(hammer, "y", ["head"]).high) <= 1e-12);
    assert(Math.abs(wire.high - archetypeExtent(hammer, "y", ["handle"]).low) <= 1e-12);
    assert(archetypeExtent(hammer, "x", ["wire"]).size >= WIRE - 1e-12);
  });

  test("grips the handle two-handed across its width at its centre line", (): void => {
    const hammer = requireArchetypeFixture(createHammerThrowArchetype({ kind: "women" }, 6));
    const handle = hammer.affordance("handle");
    const y = archetypeExtent(hammer, "y", ["handle"]);
    assert.deepEqual(handle.frame.translation, { x: 0, y: (y.low + y.high) / 2, z: 0 });
    assert(handle.length !== undefined && Math.abs(handle.length - archetypeExtent(hammer, "x", ["handle"]).size) <= 1e-12);
    assert(handle.aperture !== undefined && Math.abs(handle.aperture - y.size) <= 1e-12);
    assert.equal(handle.grip, "two-hand");
  });

  test("weighs each hammer at the rule's admission mass and rests the head on the floor", (): void => {
    for (const kind of KINDS) {
      const hammer = requireArchetypeFixture(createHammerThrowArchetype({ kind }, 1));
      assert.equal(hammer.body.mass, RULE[kind].mass);
      assert(Math.abs(archetypeExtent(hammer, "y").low) <= 1e-12);
      assert.equal(hammer.affordance("head").frame.translation.y, archetypeExtent(hammer, "y", ["head"]).size / 2);
    }
  });
});
