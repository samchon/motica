import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createVaultingPoleArchetype } from "./createVaultingPoleArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
const FOOT: number = 12 * INCH;
/** UCS Spirit's series lengths, metres. */
const SERIES = { "235": 7 * FOOT + 8 * INCH, "305": 10 * FOOT, "520": 17 * FOOT + INCH };
/** Godot's even-length tessellation: halve while a segment is longer than 0.2 m, at most 5 times. */
const TOLERANCE: number = 0.2;
const STAGES: number = 5;
/** A hand's breadth along the pole, metres. */
const HAND: number = 0.1;

type Pole = Extract<ReturnType<typeof createVaultingPoleArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"];

function links(pole: Pole): string[] {
  return pole.parts.map((p) => p.id).filter((id) => /^link\d+$/.test(id));
}

function near(actual: number | undefined, expected: number, label: string): void {
  assert(actual !== undefined, `${label}: undefined`);
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

describe("createVaultingPoleArchetype", (): void => {
  test("builds each series at its read length, standing on its plant end", (): void => {
    for (const [series, length] of Object.entries(SERIES) as [keyof typeof SERIES, number][]) {
      const pole: Pole = requireArchetypeFixture(createVaultingPoleArchetype({ series }, 1));
      const y = archetypeExtent(pole, "y");
      near(y.low, 0, `${series} plant end`);
      near(y.high, length, `${series} length`);
      assert.equal(pole.name, `vaulting pole, ${series} series`);
    }
  });

  test("draws the diameter across its band", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        {
          name: "vaulting pole diameter",
          minimum: 0.03,
          maximum: 0.045,
          source: "estimate",
          measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createVaultingPoleArchetype({}, s)), "x", ["link0"]).size,
        },
      ]),
      [],
    );
  });

  test("chains equal links to the top hand, halving until a link is at most 0.2 m or five halvings are spent", (): void => {
    for (const series of Object.keys(SERIES) as (keyof typeof SERIES)[]) {
      const pole: Pole = requireArchetypeFixture(createVaultingPoleArchetype({ series }, 2));
      const ids: string[] = links(pole);
      const top: number = pole.affordance("topGrip").frame.translation.y + HAND / 2;
      const n: number = ids.length;
      assert.equal(n, 2 ** Math.min(STAGES, Math.max(0, Math.ceil(Math.log2(top / TOLERANCE)))), series);
      for (let k: number = 0; k < n; ++k) {
        const y = archetypeExtent(pole, "y", [`link${k}`]);
        near(y.low, (k * top) / n, `${series} link${k} foot`);
        if (k < n - 1) near(y.high, ((k + 1) * top) / n, `${series} link${k} head`);
      }
    }
  });

  test("hinges every joint, each carrying the link below and riding the hinge above, all bending alike both ways", (): void => {
    const pole: Pole = requireArchetypeFixture(createVaultingPoleArchetype({ series: "305" }, 3));
    const n: number = links(pole).length;
    const travel: number | undefined = pole.affordance("bend1").travel;
    assert(travel !== undefined, "bend travel");
    assert(travel > 0);
    for (let k: number = 1; k < n; ++k) {
      const bend = pole.affordance(`bend${k}`);
      assert.equal(bend.kind, "hinge");
      assert.deepEqual(bend.parts, [`link${k - 1}`]);
      assert.equal(bend.rides, k < n - 1 ? `bend${k + 1}` : undefined);
      assert.equal(bend.travel, travel);
      assert.equal(bend.reverse, travel);
      near(bend.frame.translation.y, archetypeExtent(pole, "y", [`link${k}`]).low, `bend${k} at its joint`);
    }
  });

  test("places the top hand the drawn hold below the top and the lower hand the drawn spacing under it", (): void => {
    const pole: Pole = requireArchetypeFixture(createVaultingPoleArchetype({ series: "520", hold: 0.2, spacing: 0.5 }, 3));
    const length: number = SERIES["520"];
    near(pole.affordance("topGrip").frame.translation.y, length - 0.2 - HAND / 2, "top hand");
    near(pole.affordance("lowerGrip").frame.translation.y, length - 0.2 - 0.5 - HAND / 2, "lower hand");
    for (const grip of ["topGrip", "lowerGrip"] satisfies ("topGrip" | "lowerGrip")[]) {
      assert.equal(pole.affordance(grip).length, HAND);
      near(pole.affordance(grip).aperture,archetypeExtent(pole, "x", ["link0"]).size, `${grip} aperture`);
    }
    const shaft = pole.affordance("shaft");
    near(shaft.frame.translation.y, length / 2, "shaft middle");
    near(shaft.length,length, "shaft length");
  });

  test("plants the tip at the bottom, riding the lowest hinge", (): void => {
    const pole: Pole = requireArchetypeFixture(createVaultingPoleArchetype({ series: "235" }, 3));
    const tip = pole.affordance("tip");
    assert.deepEqual(tip.frame.translation, { x: 0, y: 0, z: 0 });
    assert.equal(tip.rides, "bend1");
    assert.equal(tip.materialPart, "link0");
  });
});
