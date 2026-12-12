import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { BedConstructionCribContact } from "./BedConstructionCribContact";
import { cribCareBedConstruction } from "./cribCareBedConstruction";
import { drawBedConstruction } from "./drawBedConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = AutoMovieArchetypeUnits.INCH;

function near(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

/** A full-size crib at the nominal 28 in by 52 3/8 in interior, its rails 35 in up, the support 26 in under them and a 6 in mattress. */
function crib() {
  const { builder, d } = requireArchetypeFixture(drawBedConstruction<BedConstructionCribContact>(
    "crib",
    { width: 28 * INCH, length: (52 + 3 / 8) * INCH },
    2,
  ));
  cribCareBedConstruction(builder, d);
  return builder.build(25);
}

describe("cribCareBedConstruction", (): void => {
  test("rests the mattress on a support 26 in under the 35 in rails (16 CFR 1508.3)", (): void => {
    const bed = crib();
    near(bed.affordance("surface").frame.translation.y, (35 - 26 + 6) * INCH, "mattress top");
    for (const id of ["leftRail", "rightRail"] satisfies ("leftRail" | "rightRail")[]) {
      const rail = bed.affordance(id);
      assert.equal(rail.kind, "bar");
      near(archetypeExtent(bed, "y", [id === "leftRail" ? "rail-left" : "rail-right"]).high, 35 * INCH, `${id} top`);
    }
  });

  test("leaves no clear gap wider than 2 3/8 in between neighbouring slats (16 CFR 1508.4)", (): void => {
    const bed = crib();
    const gap: number = (2 + 3 / 8) * INCH;
    for (const [prefix, axis] of [
      ["slat-side-a-", "z"],
      ["slat-end-a-", "x"],
    ] satisfies [string, "x" | "z"][]) {
      const slats = bed.parts.filter((part) => part.id.startsWith(prefix)).map((part) => archetypeExtent(bed, axis, [part.id]));
      assert.ok(slats.length >= 2, prefix);
      slats.sort((a, b) => a.low - b.low);
      for (let k = 1; k < slats.length; ++k) {
        const before = slats[k - 1];
        const after = slats[k];
        assert.ok(before !== undefined && after !== undefined);
        assert.ok(after.low - before.high <= gap + 1e-9, `${prefix}${k}: ${after.low - before.high}`);
      }
    }
  });
});
