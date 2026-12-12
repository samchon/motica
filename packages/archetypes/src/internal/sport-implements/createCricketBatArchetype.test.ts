import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createCricketBatArchetype } from "./createCricketBatArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** MCC Law 5's limits, metres: length, blade width and depth, the handle's greatest share. */
const LENGTH: number = 0.9652;
const WIDTH: number = 0.108;
const DEPTH: number = 0.067;
const HANDLE_SHARE: number = 0.52;

function near(actual: number | undefined, expected: number, label: string): void {
  assert(actual !== undefined, `${label}: undefined`);
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

describe("createCricketBatArchetype", (): void => {
  test("stands the bat at the Law's length with the blade's toe on the floor", (): void => {
    const bat = requireArchetypeFixture(createCricketBatArchetype({}, 3));
    near(archetypeExtent(bat, "y").low, 0, "toe");
    near(archetypeExtent(bat, "y").high, LENGTH, "length");
  });

  test("cuts the blade at the Law's width and depth", (): void => {
    const bat = requireArchetypeFixture(createCricketBatArchetype({}, 3));
    near(archetypeExtent(bat, "x", ["blade"]).size, WIDTH, "width");
    near(archetypeExtent(bat, "z", ["blade"]).size, DEPTH, "depth");
  });

  test("gives the handle the Law's greatest share of the length, seated on the blade", (): void => {
    const bat = requireArchetypeFixture(createCricketBatArchetype({}, 3));
    const handle = archetypeExtent(bat, "y", ["handle"]);
    near(handle.size, HANDLE_SHARE * LENGTH, "handle");
    near(handle.low, archetypeExtent(bat, "y", ["blade"]).high, "shoulder");
  });

  test("grips the handle at its middle and faces the blade's front at mid-height", (): void => {
    const bat = requireArchetypeFixture(createCricketBatArchetype({}, 3));
    const grip = bat.affordance("grip");
    const handle = archetypeExtent(bat, "y", ["handle"]);
    near(grip.frame.translation.y, (handle.low + handle.high) / 2, "grip middle");
    near(grip.length,handle.size, "grip length");
    assert.equal(grip.symmetry, "round");
    const face = bat.affordance("blade");
    near(face.frame.translation.z, DEPTH / 2, "face");
    near(face.frame.translation.y, archetypeExtent(bat, "y", ["blade"]).size / 2, "face height");
    near(face.width,WIDTH, "face width");
  });

  test("draws the mass inside its band and refuses one outside it", (): void => {
    for (let seed: number = 0; seed < 50; ++seed) {
      const mass: number = requireArchetypeFixture(createCricketBatArchetype({}, seed)).body.mass;
      assert(mass >= 1.1 && mass <= 1.4, `${mass}`);
    }
    assertArchetypeRefused(createCricketBatArchetype({ mass: 1.5 }, 1));
  });
});
