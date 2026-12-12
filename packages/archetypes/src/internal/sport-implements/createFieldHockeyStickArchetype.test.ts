import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createFieldHockeyStickArchetype } from "./createFieldHockeyStickArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** FIH Rules of Hockey, stick specifications 2.17 and 2.18: the stick's greatest length and the ring every part must pass, metres. */
const LENGTH: number = 1.05;
const RING: number = 0.051;
/** FIH: the greatest mass, kilograms. */
const MASS: number = 0.737;

function near(actual: number | undefined, expected: number, label: string): void {
  assert(actual !== undefined, `${label}: undefined`);
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

describe("createFieldHockeyStickArchetype", (): void => {
  test("stands the stick at the rule's length with the head on the floor", (): void => {
    const stick = requireArchetypeFixture(createFieldHockeyStickArchetype({}, 3));
    near(archetypeExtent(stick, "y").low, 0, "floor");
    near(archetypeExtent(stick, "y").high, LENGTH, "length");
  });

  test("passes every part's section through the rule's 51 mm ring", (): void => {
    const stick = requireArchetypeFixture(createFieldHockeyStickArchetype({}, 3));
    for (const part of ["shaft", "heel", "head", "toe"])
      assert(archetypeExtent(stick, "z", [part]).size <= RING + 1e-12, part);
    for (const part of ["shaft", "heel"]) assert(archetypeExtent(stick, "x", [part]).size <= RING + 1e-12, part);
  });

  test("joins heel to shaft without a gap, the shaft running to the top", (): void => {
    const stick = requireArchetypeFixture(createFieldHockeyStickArchetype({}, 3));
    near(archetypeExtent(stick, "y", ["heel"]).high, archetypeExtent(stick, "y", ["shaft"]).low, "joint");
    near(archetypeExtent(stick, "y", ["head"]).low, 0, "head on floor");
  });

  test("grips the whole shaft at its middle and faces the head's front", (): void => {
    const stick = requireArchetypeFixture(createFieldHockeyStickArchetype({}, 3));
    const grip = stick.affordance("grip");
    const y = archetypeExtent(stick, "y", ["shaft"]);
    near(grip.frame.translation.y, (y.low + y.high) / 2, "grip middle");
    near(grip.length,y.size, "grip length");
    near(grip.aperture,RING, "aperture");
    assert.equal(grip.symmetry, "round");
    near(stick.affordance("blade").frame.translation.z, archetypeExtent(stick, "z", ["head"]).high, "face");
  });

  test("draws the mass under the rule's ceiling and refuses one above it", (): void => {
    for (let seed: number = 0; seed < 50; ++seed) {
      const mass: number = requireArchetypeFixture(createFieldHockeyStickArchetype({}, seed)).body.mass;
      assert(mass >= 0.5 && mass <= MASS, `${mass}`);
    }
    assert.equal(requireArchetypeFixture(createFieldHockeyStickArchetype({ mass: MASS }, 1)).body.mass, MASS);
    assertArchetypeRefused(createFieldHockeyStickArchetype({ mass: 0.74 }, 1));
  });
});
