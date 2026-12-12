import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createCueArchetype } from "./createCueArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
const OUNCE: number = 0.028349523125;
/** The makers' 58 in cue; Viking's butt diameters; 18 to 21 oz. */
const LENGTH: number = 58 * INCH;
const BUTTS = { standard: 1.25 * INCH, skinny: 1.205 * INCH, average: 1.295 * INCH };

function near(actual: number | undefined, expected: number, label: string): void {
  assert(actual !== undefined, `${label}: undefined`);
  assert(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual}, ${expected} expected`);
}

describe("createCueArchetype", (): void => {
  test("lays the 58 in cue along X centred on the joint, half butt and half shaft", (): void => {
    const cue = requireArchetypeFixture(createCueArchetype({}, 1));
    const x = archetypeExtent(cue, "x");
    near(x.size, LENGTH, "length");
    near(x.low, -LENGTH / 2, "butt end");
    near(archetypeExtent(cue, "x", ["butt"]).high, 0, "joint");
  });

  test("turns each butt at its Viking diameter and rests it on the floor", (): void => {
    for (const [buttSize, diameter] of Object.entries(BUTTS) as [keyof typeof BUTTS, number][]) {
      const cue = requireArchetypeFixture(createCueArchetype({ buttSize }, 1));
      near(archetypeExtent(cue, "y", ["butt"]).size, diameter, buttSize);
      near(archetypeExtent(cue, "y").low, 0, `${buttSize} on the floor`);
      near(cue.affordance("butt").aperture,diameter, `${buttSize} aperture`);
    }
  });

  test("narrows the shaft from the butt toward the tip", (): void => {
    const cue = requireArchetypeFixture(createCueArchetype({ buttSize: "average", shaft: "11.5mm" }, 1));
    const butt: number = archetypeExtent(cue, "z", ["butt"]).size;
    const back: number = archetypeExtent(cue, "z", ["shaft-back"]).size;
    const front: number = archetypeExtent(cue, "z", ["shaft-front"]).size;
    assert(butt > back && back > front, `${butt} ${back} ${front}`);
  });

  test("draws every butt and shaft pairing and the mass across the makers' band", (): void => {
    const pairs: Set<string | null> = new Set();
    for (let seed: number = 0; seed < 200; ++seed) pairs.add(requireArchetypeFixture(createCueArchetype({}, seed)).name);
    assert.equal(pairs.has(null), false);
    assert.equal(pairs.size, 12);
    assert.deepEqual(
      archetypeBandSweep([
        {
          name: "cue mass",
          minimum: 18 * OUNCE,
          maximum: 21 * OUNCE,
          source: "Viking and McDermott",
          measure: (s: number): number => requireArchetypeFixture(createCueArchetype({}, s)).body.mass,
        },
      ]),
      [],
    );
  });

  test("grips the butt and bridges the shaft at their halves' middles, tipping the +X end", (): void => {
    const cue = requireArchetypeFixture(createCueArchetype({}, 3));
    near(cue.affordance("butt").frame.translation.x, -LENGTH / 4, "butt grip");
    near(cue.affordance("shaft").frame.translation.x, LENGTH / 4, "bridge");
    near(cue.affordance("butt").length,LENGTH / 2, "butt length");
    near(cue.affordance("shaft").length,LENGTH / 2, "shaft length");
    near(cue.affordance("tip").frame.translation.x, archetypeExtent(cue, "x").high, "tip");
    assert.equal(cue.affordance("shaft").grip, "precision");
  });
});
