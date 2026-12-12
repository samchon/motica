import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createCueTableArchetype } from "./createCueTableArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
/** WPA Recommended Equipment Specifications for a 9 ft table: the playing surface 100 (+1/8) by 50 (+1/8) in (5), the bed 29 1/4 to 31 in up (2), the cushion's nose 62.5 to 64.5% of the 2 1/4 in ball (7, 16), rails 4 to 7 1/2 in wide (6), the corner mouth 4.5 in and the side mouth 5 in at their lower ends (9). */
const LENGTH: readonly [number, number] = [100 * INCH, 100.125 * INCH];
const WIDTH: readonly [number, number] = [50 * INCH, 50.125 * INCH];
const HEIGHT: readonly [number, number] = [29.25 * INCH, 31 * INCH];
const NOSE: readonly [number, number] = [0.625, 0.645];
const BALL: number = 2.25 * INCH;
const RAIL: readonly [number, number] = [4 * INCH, 7.5 * INCH];
const CORNER: number = 4.5 * INCH;
const SIDE: number = 5 * INCH;
const BED = ["bed-center", "bed-side--1--1", "bed-side--1-1", "bed-side-1--1", "bed-side-1-1"];
const SIDE_RAILS = ["rail-left", "rail-left-foot", "rail-right", "rail-right-foot"];

type Table = Extract<ReturnType<typeof createCueTableArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"];

function near(actual: number | undefined, expected: number, label: string): void {
  assert(actual !== undefined, `${label}: undefined`);
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

function band(name: string, range: readonly [number, number], measure: (table: Table) => number) {
  return {
    name,
    minimum: range[0],
    maximum: range[1],
    source: "WPA Recommended Equipment Specifications",
    measure: (s: number): number => measure(requireArchetypeFixture(createCueTableArchetype({}, s))),
  };
}

describe("createCueTableArchetype", (): void => {
  test("draws the surface, bed height, nose and rail across the WPA bands", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        band("playing length", LENGTH, (t) => archetypeExtent(t, "z", BED).size),
        band("playing width", WIDTH, (t) => archetypeExtent(t, "x", BED).size),
        band("bed height", HEIGHT, (t) => archetypeExtent(t, "y", BED).high),
        band("nose over the ball", NOSE, (t) => (archetypeExtent(t, "y", ["rail-head"]).high - archetypeExtent(t, "y", BED).high) / BALL),
        band("rail width", RAIL, (t) => archetypeExtent(t, "x", ["rail-left"]).size),
      ]),
      [],
    );
  });

  test("seats the bed level on the cabinet and the rails on the cabinet's rim, flush round the bed", (): void => {
    const table: Table = requireArchetypeFixture(createCueTableArchetype({}, 2));
    const bed = archetypeExtent(table, "y", BED);
    const tray: number = archetypeExtent(table, "y", ["cabinet"]).high;
    near(archetypeExtent(table, "y", ["cabinet"]).low, 0, "cabinet on the floor");
    for (const part of BED) {
      near(archetypeExtent(table, "y", [part]).low, tray, `${part} on the cabinet`);
      near(archetypeExtent(table, "y", [part]).high, bed.high, `${part} level`);
    }
    const x = archetypeExtent(table, "x", BED);
    const z = archetypeExtent(table, "z", BED);
    near(archetypeExtent(table, "x", ["rail-left"]).low, x.high, "left rail against the bed");
    near(archetypeExtent(table, "x", ["rail-right"]).high, x.low, "right rail against the bed");
    near(archetypeExtent(table, "z", ["rail-head"]).high, z.low, "head rail against the bed");
    near(archetypeExtent(table, "z", ["rail-foot"]).low, z.high, "foot rail against the bed");
    const rail: number = archetypeExtent(table, "x", ["rail-left"]).size;
    near(archetypeExtent(table, "x", ["cabinet"]).size, x.size + 2 * rail, "cabinet width");
    near(archetypeExtent(table, "z", ["cabinet"]).size, z.size + 2 * rail, "cabinet length");
    for (const part of [...SIDE_RAILS, "rail-head", "rail-foot"]) near(archetypeExtent(table, "y", [part]).low, tray, `${part} on the cabinet`);
  });

  test("opens each corner pocket 4.5 in across its mouth and each side pocket 5 in", (): void => {
    const table: Table = requireArchetypeFixture(createCueTableArchetype({}, 3));
    const x = archetypeExtent(table, "x", BED);
    const z = archetypeExtent(table, "z", BED);
    // The rails stop `CORNER / √2` short of each corner along both legs, so the mouth's diagonal is the corner width.
    near(x.high - archetypeExtent(table, "x", ["rail-head"]).high, CORNER / Math.SQRT2, "head rail stops short of the corner");
    near(archetypeExtent(table, "z", ["rail-left"]).low - z.low, CORNER / Math.SQRT2, "side rail stops short of the corner");
    near(archetypeExtent(table, "z", ["rail-left-foot"]).low - archetypeExtent(table, "z", ["rail-left"]).high, SIDE, "side mouth");
    near(archetypeExtent(table, "z", ["bed-side-1-1"]).low - archetypeExtent(table, "z", ["bed-side-1--1"]).high, SIDE, "side pocket cut");
  });

  test("puts the six pockets at the bed's corners and the long sides' middles", (): void => {
    const table: Table = requireArchetypeFixture(createCueTableArchetype({ width: 50 * INCH, length: 100 * INCH, height: 30 * INCH }, 4));
    const w: number = 25 * INCH;
    const l: number = 50 * INCH;
    const c: number = CORNER / Math.SQRT2 / 2;
    const expected = {
      headLeftPocket: [w - c, -(l - c)],
      headRightPocket: [-(w - c), -(l - c)],
      leftPocket: [w, 0],
      rightPocket: [-w, 0],
      footLeftPocket: [w - c, l - c],
      footRightPocket: [-(w - c), l - c],
    } satisfies Record<string, [number, number]>;
    for (const [id, [x, z]] of Object.entries(expected) as [keyof typeof expected, readonly [number, number]][]) {
      const at = table.affordance(id).frame.translation;
      near(at.x, x, `${id} x`);
      near(at.z, z, `${id} z`);
      near(at.y, 30 * INCH, `${id} on the bed`);
    }
  });

  test("lays the bed surface and runs a ledge along each cushion's nose", (): void => {
    const table: Table = requireArchetypeFixture(createCueTableArchetype({}, 5));
    const bed = table.affordance("bed");
    near(bed.frame.translation.y, archetypeExtent(table, "y", BED).high, "bed surface height");
    near(bed.width,archetypeExtent(table, "x", BED).size, "bed surface width");
    near(bed.depth,archetypeExtent(table, "z", BED).size, "bed surface depth");
    const nose: number = archetypeExtent(table, "y", ["rail-head"]).high;
    for (const [ledge, rail] of [
      ["leftRail", "rail-left"],
      ["rightRail", "rail-right"],
      ["headRail", "rail-head"],
      ["footRail", "rail-foot"],
    ] satisfies ["leftRail" | "rightRail" | "headRail" | "footRail", string][]) {
      const affordance = table.affordance(ledge);
      assert.equal(affordance.kind, "ledge");
      near(affordance.frame.translation.y, nose, `${ledge} at the nose`);
      const along: "x" | "z" = ledge === "headRail" || ledge === "footRail" ? "x" : "z";
      near(affordance.length,archetypeExtent(table, along, [rail]).size, `${ledge} length`);
    }
  });
});
