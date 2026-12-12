import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createLacrosseCrosseArchetype } from "./createLacrosseCrosseArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** World Lacrosse Sixes Rules §2.2.1: the crosse's length band and the head's length, metres. */
const LENGTH: readonly [number, number] = [0.9, 1.1];
const HEAD: number = 0.254;

const RIMS: string[] = Array.from({ length: 12 }, (_, i: number): string => `rim-${i}`);

function near(actual: number | undefined, expected: number, label: string): void {
  assert(actual !== undefined, `${label}: undefined`);
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

describe("createLacrosseCrosseArchetype", (): void => {
  test("draws the crosse's overall length across the Sixes band", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        {
          name: "lacrosse crosse length",
          minimum: LENGTH[0],
          maximum: LENGTH[1],
          source: "World Lacrosse Sixes",
          measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createLacrosseCrosseArchetype({}, s)), "y", ["shaft"]).high,
        },
      ]),
      [],
    );
  });

  test("closes the head's rim on itself from the floor to the shaft's foot", (): void => {
    const crosse = requireArchetypeFixture(createLacrosseCrosseArchetype({}, 3));
    const rim = archetypeExtent(crosse, "y", RIMS);
    near(rim.low, 0, "scoop on floor");
    near(archetypeExtent(crosse, "y", ["shaft"]).low, HEAD, "shaft foot");
    assert(rim.high >= HEAD, "rim reaches the throat");
  });

  test("spans the head symmetrically about the shaft and hangs the mesh behind the face", (): void => {
    const crosse = requireArchetypeFixture(createLacrosseCrosseArchetype({}, 3));
    const x = archetypeExtent(crosse, "x", RIMS);
    near(x.low, -x.high, "symmetric head");
    const meshes: string[] = RIMS.filter((_, i: number): boolean => i % 2 === 0).map((r: string): string => r.replace("rim", "mesh"));
    assert(archetypeExtent(crosse, "z", meshes).low < archetypeExtent(crosse, "z", RIMS).low, "pocket depth");
  });

  test("seats the ball's pocket behind the face, inside the head", (): void => {
    const crosse = requireArchetypeFixture(createLacrosseCrosseArchetype({}, 3));
    const pocket = crosse.affordance("pocket").frame.translation;
    assert(pocket.z < 0);
    assert(pocket.y > 0 && pocket.y < HEAD);
  });

  test("puts the scoop at the head's floor end and grips the whole shaft", (): void => {
    const crosse = requireArchetypeFixture(createLacrosseCrosseArchetype({}, 3));
    assert(crosse.affordance("scoop").frame.translation.y < HEAD / 4);
    const grip = crosse.affordance("grip");
    const y = archetypeExtent(crosse, "y", ["shaft"]);
    near(grip.frame.translation.y, (y.low + y.high) / 2, "grip middle");
    near(grip.length,y.size, "grip length");
    near(grip.aperture,archetypeExtent(crosse, "x", ["shaft"]).size, "aperture is the shaft's diameter");
  });

  test("draws the mass inside its band and repeats for a seed", (): void => {
    for (let seed: number = 0; seed < 50; ++seed) {
      const mass: number = requireArchetypeFixture(createLacrosseCrosseArchetype({}, seed)).body.mass;
      assert(mass >= 0.28 && mass <= 0.45, `${mass}`);
    }
    assert.equal(
      JSON.stringify(requireArchetypeFixture(createLacrosseCrosseArchetype({}, 8)).shapes()),
      JSON.stringify(requireArchetypeFixture(createLacrosseCrosseArchetype({}, 8)).shapes()),
    );
  });
});
