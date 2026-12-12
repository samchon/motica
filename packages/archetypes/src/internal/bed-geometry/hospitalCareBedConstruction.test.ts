import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { BedConstructionHospitalContact } from "./BedConstructionHospitalContact";
import { drawBedConstruction } from "./drawBedConstruction";
import { hospitalCareBedConstruction } from "./hospitalCareBedConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

/** A GoBed II with its litter at 0.5 m: a 0.91 m by 2.13 m surface, 1.016 m overall, a 0.15 m Isoflex mattress and 0.22 m siderails. */
function hospital() {
  const { builder, d } = requireArchetypeFixture(drawBedConstruction<BedConstructionHospitalContact>("hospital", { litter: 0.5 }, 3));
  hospitalCareBedConstruction(builder, d);
  return builder.build(200);
}

describe("hospitalCareBedConstruction", (): void => {
  test("lays the patient surface on the litter plus the mattress, with casters on the floor", (): void => {
    const bed = hospital();
    const surface = bed.affordance("surface");
    near(surface.frame.translation.y, 0.5 + 0.15, "surface top");
    assert.equal(surface.width, 0.91);
    assert.equal(surface.depth, 2.13);
    near(archetypeExtent(bed, "y").low, 0, "caster bottoms");
    near(archetypeExtent(bed, "z").size, 2.394, "overall length");
  });

  test("tops each siderail 0.22 m over the surface, centred in the panel between the surface and the overall width", (): void => {
    const bed = hospital();
    for (const [id, sign] of [
      ["leftRail", 1],
      ["rightRail", -1],
    ] satisfies ["leftRail" | "rightRail", number][]) {
      const rail = bed.affordance(id);
      near(rail.frame.translation.y, 0.65 + 0.22, `${id} top`);
      near(rail.frame.translation.x, (sign * (1.016 + 0.91)) / 4, `${id} x`);
      near(AutoMovieArchetypeFrame.axis(rail.frame, "y").x, sign, `${id} faces out`);
      assert.equal(rail.length, 2.13);
    }
    near(archetypeExtent(bed, "x", ["rail-left", "rail-right"]).size, 1.016, "rails span the overall width");
  });
});
