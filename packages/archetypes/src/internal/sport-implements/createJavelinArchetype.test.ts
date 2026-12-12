import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createJavelinArchetype } from "./createJavelinArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** World Athletics Technical Rules 38.8 and 38.10: length, thickest diameter and centre of gravity from the point, metres; admission mass, kilograms. */
const RULE = {
  men: { length: [2.6, 2.7], diameter: [0.025, 0.03], balance: [0.9, 1.06], mass: 0.8 },
  women: { length: [2.2, 2.3], diameter: [0.02, 0.025], balance: [0.8, 0.92], mass: 0.6 },
} satisfies Record<string, Record<string, number | [number, number]>>;
const KINDS = ["men", "women"] satisfies ("men" | "women")[];

type Javelin = Extract<ReturnType<typeof createJavelinArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"];

/** The mass centre's height along the javelin, from the parts' masses at their colliders' middles. */
function massCentre(javelin: Javelin): number {
  let moment: number = 0;
  let total: number = 0;
  for (const [part, mass] of Object.entries(javelin.masses)) {
    const y = archetypeExtent(javelin, "y", [part]);
    moment += mass * (y.low + y.high) / 2;
    total += mass;
  }
  return moment / total;
}

describe("createJavelinArchetype", (): void => {
  test("draws length, thickest diameter and centre of gravity across the rule's bands", (): void => {
    assert.deepEqual(
      archetypeBandSweep(
        KINDS.flatMap((kind) => [
          {
            name: `${kind}'s javelin length`,
            minimum: RULE[kind].length[0],
            maximum: RULE[kind].length[1],
            source: "World Athletics Technical Rule 38.10",
            measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createJavelinArchetype({ kind }, s)), "y").size,
          },
          {
            name: `${kind}'s javelin shaft diameter`,
            minimum: RULE[kind].diameter[0],
            maximum: RULE[kind].diameter[1],
            source: "World Athletics Technical Rule 38.10",
            measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createJavelinArchetype({ kind }, s)), "x", ["shaft", "tail"]).size,
          },
          {
            name: `${kind}'s javelin centre of gravity`,
            minimum: RULE[kind].balance[0],
            maximum: RULE[kind].balance[1],
            source: "World Athletics Technical Rule 38.10",
            measure: (s: number): number => massCentre(requireArchetypeFixture(createJavelinArchetype({ kind }, s))),
            tolerance: 1e-9,
          },
        ]),
      ),
      [],
    );
  });

  test("balances the javelin on the cord's middle, where the hand grips it", (): void => {
    for (const kind of KINDS)
      for (const seed of [0, 7, 19]) {
        const javelin: Javelin = requireArchetypeFixture(createJavelinArchetype({ kind }, seed));
        const cord = archetypeExtent(javelin, "y", ["cord"]);
        const middle: number = (cord.low + cord.high) / 2;
        assert(Math.abs(massCentre(javelin) - middle) <= 1e-9, `${kind} ${seed}`);
        assert(Math.abs(javelin.affordance("grip").frame.translation.y - middle) <= 1e-12);
        const length: number | undefined = javelin.affordance("grip").length;
        assert(length !== undefined && Math.abs(length - cord.size) <= 1e-12);
      }
  });

  test("weighs each javelin at the rule's admission mass", (): void => {
    for (const kind of KINDS) assert.equal(requireArchetypeFixture(createJavelinArchetype({ kind }, 2)).body.mass, RULE[kind].mass);
  });

  test("wraps the cord proud of the shaft, gripped across its wrapped diameter", (): void => {
    const javelin: Javelin = requireArchetypeFixture(createJavelinArchetype({ kind: "men" }, 2));
    const cord: number = archetypeExtent(javelin, "x", ["cord"]).size;
    assert(cord > archetypeExtent(javelin, "x", ["shaft"]).size);
    const aperture: number | undefined = javelin.affordance("grip").aperture;
    assert(aperture !== undefined && Math.abs(aperture - cord) <= 1e-12);
  });

  test("stands the point on the floor and faces its surface down the shaft", (): void => {
    const javelin: Javelin = requireArchetypeFixture(createJavelinArchetype({ kind: "women" }, 2));
    assert(Math.abs(archetypeExtent(javelin, "y").low) <= 1e-12);
    assert.deepEqual(javelin.affordance("point").frame.translation, { x: 0, y: 0, z: 0 });
  });

  test("places the centre of mass on the axis at the authored balance at each corner of the rule's bands", (): void => {
    for (const kind of KINDS)
      for (const length of RULE[kind].length)
        for (const balance of RULE[kind].balance) {
          const javelin: Javelin = requireArchetypeFixture(createJavelinArchetype({ kind, length, balance }));
          const centre = javelin.properties.centerOfMass;
          const label: string = `${kind} ${length} m balanced at ${balance} m`;
          assert(Math.abs(centre.y - balance) <= 1e-9 && Math.hypot(centre.x, centre.z) <= 1e-9, label);
          assert.equal(javelin.dimensions.length, length);
        }
  });

  test("refuses a length or balance a millimetre past either end of the rule's band on that dimension", (): void => {
    for (const kind of KINDS)
      for (const axis of ["length", "balance"] satisfies ("length" | "balance")[])
        for (const value of [RULE[kind][axis][0] - 0.001, RULE[kind][axis][1] + 0.001])
          assertArchetypeRefused(createJavelinArchetype({ kind, [axis]: value }), { axis }, `${kind} ${axis} ${value}`);
  });
});
