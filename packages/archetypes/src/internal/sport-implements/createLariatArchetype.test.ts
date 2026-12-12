import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createLariatArchetype } from "./createLariatArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
/** The repository's provisional lariat bands, metres: the rope 5/16 to 3/8 in thick, the loop 1.2 to 2.2 across, the spoke 0.9 to 1.5 long. */
const DIAMETER: readonly [number, number] = [(5 / 16) * INCH, (3 / 8) * INCH];
const LOOP: readonly [number, number] = [1.2, 2.2];
const SPOKE: readonly [number, number] = [0.9, 1.5];
/** The authored hondo length, coil radius and rods per circle. */
const HONDO: number = 0.06;
const COIL: number = 0.18;
const SEGMENTS: number = 16;

type Lariat = Extract<ReturnType<typeof createLariatArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"];

function near(actual: number, expected: number, tolerance: number, label: string): void {
  assert(Math.abs(actual - expected) <= tolerance, `${label}: ${actual}, ${expected} expected`);
}

function ids(lariat: Lariat, pattern: RegExp): string[] {
  return lariat.parts.map((p) => p.id).filter((id) => pattern.test(id));
}

function band(name: string, range: readonly [number, number], measure: (lariat: Lariat) => number) {
  return {
    name,
    minimum: range[0],
    maximum: range[1],
    source: "provisional",
    measure: (s: number): number => measure(requireArchetypeFixture(createLariatArchetype({}, s))),
  };
}

describe("createLariatArchetype", (): void => {
  test("draws the rope's thickness, the loop and the spoke across their bands", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        band("rope diameter", DIAMETER, (l) => archetypeExtent(l, "y", ["spoke"]).size),
        band("loop", LOOP, (l) => {
          const width: number | undefined = l.affordance("loop").width;
          assert(width !== undefined, "loop width");
          return width;
        }),
        band("spoke", SPOKE, (l) => archetypeExtent(l, "z", ["spoke"]).size),
      ]),
      [],
    );
  });

  test("lays the loop as a ring of the drawn width on the ground, closing at the hondo", (): void => {
    const lariat: Lariat = requireArchetypeFixture(createLariatArchetype({ loop: 1.6, diameter: 0.009 }, 1));
    const loop: string[] = ids(lariat, /^loop\d+$/);
    assert.equal(loop.length, SEGMENTS);
    near(archetypeExtent(lariat, "x", loop).size, 1.6 + 0.009, 3e-3, "loop across");
    near(archetypeExtent(lariat, "z", loop).high, 0.8 + 0.0045, 1e-3, "loop's far side at the hondo");
    near(archetypeExtent(lariat, "y", loop).low, 0, 1e-12, "loop on the ground");
    near(archetypeExtent(lariat, "z", ["hondo"]).low, 0.8, 1e-3, "hondo at the loop");
    near(archetypeExtent(lariat, "z", ["hondo"]).size, HONDO, 1e-3, "hondo length");
    assert(archetypeExtent(lariat, "y", ["hondo"]).size > archetypeExtent(lariat, "y", ["spoke"]).size, "the hondo knot is thicker than the rope");
  });

  test("runs the spoke from the hondo to the swinging hand", (): void => {
    const lariat: Lariat = requireArchetypeFixture(createLariatArchetype({ loop: 1.6, spoke: 1.2 }, 2));
    const hand: number = 0.8 + HONDO + 1.2;
    near(archetypeExtent(lariat, "z", ["spoke"]).high, hand, 1e-3, "spoke reaches the hand");
    near(lariat.affordance("spoke").frame.translation.z, hand, 1e-12, "hand on the spoke's end");
  });

  test("coils what the loop, hondo and spoke leave of the rope, to the nearest turn, stacked on the ground", (): void => {
    for (const [length, loop, spoke] of [
      [9.2, 1.2, 0.9],
      [10, 1.6, 1.2],
      [10.6, 2.2, 1.5],
    ] satisfies [number, number, number][]) {
      const lariat: Lariat = requireArchetypeFixture(createLariatArchetype({ length, loop, spoke, diameter: 0.009 }, 3));
      const turns: number = ids(lariat, /^coil\d+-\d+$/).length / SEGMENTS;
      assert(Number.isInteger(turns) && turns >= 1, `${length}: ${turns} turns`);
      const left: number = length - (Math.PI * loop + HONDO + spoke);
      assert(Math.abs(left - turns * 2 * Math.PI * COIL) <= Math.PI * COIL + 1e-9, `${length}: ${turns} turns for ${left} m`);
      const stack = archetypeExtent(lariat, "y", ids(lariat, /^coil\d+-\d+$/));
      near(stack.low, 0, 1e-12, `${length} coils on the ground`);
      near(stack.size, turns * 0.009, 1e-3, `${length} coils stacked a rope's thickness each`);
    }
  });

  test("holds the coils at their near side, beyond the swinging hand", (): void => {
    const lariat: Lariat = requireArchetypeFixture(createLariatArchetype({ loop: 1.6, spoke: 1.2 }, 4));
    const coils = lariat.affordance("coils").frame.translation;
    const coil = archetypeExtent(lariat, "z", ids(lariat, /^coil0-\d+$/));
    near(coils.z, coil.low, 5e-3, "coils' near side");
    assert(coils.z > lariat.affordance("spoke").frame.translation.z, "beyond the swinging hand");
    near(lariat.affordance("hondo").frame.translation.z, 0.8, 1e-12, "hondo surface");
  });
});
