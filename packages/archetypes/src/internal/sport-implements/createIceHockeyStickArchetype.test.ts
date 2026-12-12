import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createIceHockeyStickArchetype } from "./createIceHockeyStickArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** IIHF Rule 10.1's limits, metres: the stick's length and the blade's length and height. */
const LENGTH: number = 1.63;
const BLADE_LENGTH: number = 0.32;
const BLADE_HEIGHT: readonly [number, number] = [0.05, 0.076];
/** The rule's shaft section, metres: width and depth. */
const SHAFT: readonly [number, number] = [0.03, 0.025];

function near(actual: number | undefined, expected: number, label: string): void {
  assert(actual !== undefined, `${label}: undefined`);
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

describe("createIceHockeyStickArchetype", (): void => {
  test("draws the blade's height across IIHF Rule 10.1's band", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        {
          name: "ice hockey blade height",
          minimum: BLADE_HEIGHT[0],
          maximum: BLADE_HEIGHT[1],
          source: "IIHF Rule 10.1",
          measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createIceHockeyStickArchetype({}, s)), "y", ["blade"]).size,
        },
      ]),
      [],
    );
  });

  test("stands the stick at the rule's length with the blade on the floor", (): void => {
    const stick = requireArchetypeFixture(createIceHockeyStickArchetype({}, 3));
    near(archetypeExtent(stick, "y").low, 0, "floor");
    near(archetypeExtent(stick, "y").high, LENGTH, "length");
  });

  test("reaches the blade the rule's length forward from the heel along +X", (): void => {
    const blade = archetypeExtent(requireArchetypeFixture(createIceHockeyStickArchetype({}, 3)), "x", ["blade"]);
    near(blade.low, 0, "heel");
    near(blade.size, BLADE_LENGTH, "blade length");
  });

  test("sections the shaft at the rule's width and depth, from the blade's top to the end", (): void => {
    const stick = requireArchetypeFixture(createIceHockeyStickArchetype({}, 3));
    near(archetypeExtent(stick, "x", ["shaft"]).size, SHAFT[0], "shaft width");
    near(archetypeExtent(stick, "z", ["shaft"]).size, SHAFT[1], "shaft depth");
    near(archetypeExtent(stick, "y", ["shaft"]).low, archetypeExtent(stick, "y", ["blade"]).high, "shaft foot");
  });

  test("grips the whole shaft at its middle, the grasp as wide as its depth", (): void => {
    const stick = requireArchetypeFixture(createIceHockeyStickArchetype({}, 3));
    const grip = stick.affordance("grip");
    const y = archetypeExtent(stick, "y", ["shaft"]);
    near(grip.frame.translation.y, (y.low + y.high) / 2, "grip middle");
    near(grip.length,y.size, "grip length");
    near(grip.aperture,SHAFT[1], "aperture");
    assert.equal(grip.symmetry, "half");
  });

  test("faces the blade's front at mid-length and mid-height, as wide as the blade", (): void => {
    const stick = requireArchetypeFixture(createIceHockeyStickArchetype({}, 3));
    const blade = stick.affordance("blade");
    near(blade.frame.translation.z, archetypeExtent(stick, "z", ["blade"]).high, "face");
    near(blade.frame.translation.x, BLADE_LENGTH / 2, "face middle");
    near(blade.frame.translation.y, archetypeExtent(stick, "y", ["blade"]).size / 2, "face height");
    near(blade.width,BLADE_LENGTH, "face width");
  });

  test("draws the mass inside its band and takes an authored mass exactly", (): void => {
    for (let seed: number = 0; seed < 50; ++seed) {
      const mass: number = requireArchetypeFixture(createIceHockeyStickArchetype({}, seed)).body.mass;
      assert(mass >= 0.4 && mass <= 0.6, `${mass}`);
    }
    assert.equal(requireArchetypeFixture(createIceHockeyStickArchetype({ mass: 0.45 }, 1)).body.mass, 0.45);
  });
});
