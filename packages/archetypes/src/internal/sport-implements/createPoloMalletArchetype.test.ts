import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createPoloMalletArchetype } from "./createPoloMalletArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
/** The repository's provisional polo mallet bands, metres: 48 to 54 in long, the head 0.21 to 0.24 long and 0.045 to 0.055 across, the grip 0.025 to 0.03 across. */
const LENGTH: readonly [number, number] = [48 * INCH, 54 * INCH];
const HEAD_LENGTH: readonly [number, number] = [0.21, 0.24];
const HEAD_DIAMETER: readonly [number, number] = [0.045, 0.055];
const GRIP_DIAMETER: readonly [number, number] = [0.025, 0.03];
/** The authored grip length and sling height, metres. */
const GRIP: number = 0.2;
const SLING: number = 0.12;
const SLINGS = ["sling0", "sling1", "sling2", "sling3"];

type Mallet = Extract<ReturnType<typeof createPoloMalletArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"];

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

function band(name: string, range: readonly [number, number], measure: (mallet: Mallet) => number) {
  return {
    name,
    minimum: range[0],
    maximum: range[1],
    source: "provisional",
    measure: (s: number): number => measure(requireArchetypeFixture(createPoloMalletArchetype({}, s))),
  };
}

describe("createPoloMalletArchetype", (): void => {
  test("draws the length, head and grip across their bands", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        band("mallet length", LENGTH, (m) => archetypeExtent(m, "y", ["grip"]).high),
        band("head length", HEAD_LENGTH, (m) => archetypeExtent(m, "x", ["head"]).size),
        band("head diameter", HEAD_DIAMETER, (m) => archetypeExtent(m, "y", ["head"]).size),
        band("grip diameter", GRIP_DIAMETER, (m) => archetypeExtent(m, "x", ["grip"]).size),
      ]),
      [],
    );
  });

  test("lays the head across the shaft's foot on the ground, its full length from end to end", (): void => {
    const mallet: Mallet = requireArchetypeFixture(createPoloMalletArchetype({ headLength: 0.23, headDiameter: 0.05 }, 1));
    const x = archetypeExtent(mallet, "x", ["head"]);
    near(x.low, -0.115, "head's near end");
    near(x.high, 0.115, "head's far end");
    near(archetypeExtent(mallet, "y", ["head"]).low, 0, "head on the ground");
    near(archetypeExtent(mallet, "y").low, 0, "nothing below the head");
  });

  test("rises the cane from the head's top into the grip, and the grip to the mallet's top", (): void => {
    const mallet: Mallet = requireArchetypeFixture(createPoloMalletArchetype({ length: 1.3, headDiameter: 0.05, gripDiameter: 0.028 }, 2));
    near(archetypeExtent(mallet, "y", ["shaft"]).low, 0.05, "cane on the head");
    near(archetypeExtent(mallet, "y", ["shaft"]).high, 1.3 - GRIP, "cane into the grip");
    near(archetypeExtent(mallet, "y", ["grip"]).low, 1.3 - GRIP, "grip's foot");
    near(archetypeExtent(mallet, "y", ["grip"]).high, 1.3, "grip's top");
    assert(archetypeExtent(mallet, "x", ["shaft"]).size < archetypeExtent(mallet, "x", ["grip"]).size, "the grip wraps the cane");
  });

  test("hangs the wrist sling from the top as a loop the sling's height deep", (): void => {
    const mallet: Mallet = requireArchetypeFixture(createPoloMalletArchetype({ length: 1.3 }, 3));
    const y = archetypeExtent(mallet, "y", SLINGS);
    assert(Math.abs(y.high - 1.3) <= 0.005, `sling's top at the mallet's top: ${y.high}`);
    assert(Math.abs(1.3 - SLING - y.low) <= 0.005, `sling's bottom: ${y.low}`);
    const sling = mallet.affordance("sling");
    near(sling.frame.translation.y, 1.3 - SLING / 2, "sling handle");
    assert.equal(sling.aperture, SLING);
  });

  test("gives the hand the grip, and strikes with the head's long side", (): void => {
    const mallet: Mallet = requireArchetypeFixture(createPoloMalletArchetype({ length: 1.3, headDiameter: 0.05, gripDiameter: 0.028, headLength: 0.22 }, 4));
    const grip = mallet.affordance("grip");
    near(grip.frame.translation.y, 1.3 - GRIP / 2, "grip middle");
    assert.equal(grip.aperture, 0.028);
    assert.equal(grip.length, GRIP);
    const face = mallet.affordance("face");
    assert.deepEqual(face.frame.translation, { x: 0, y: 0.025, z: 0.025 });
    assert.equal(face.width, 0.22);
    assert.equal(mallet.affordance("head").direction, "along");
  });
});
