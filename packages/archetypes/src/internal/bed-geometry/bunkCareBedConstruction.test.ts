import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import type { BedConstructionBunkContact } from "./BedConstructionBunkContact";
import { bunkCareBedConstruction } from "./bunkCareBedConstruction";
import { drawBedConstruction } from "./drawBedConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

/** An IKEA MYDAL with 0.15 m mattresses: 0.2 m free under the lower bed and 0.91 m between the beds. */
function bunk() {
  const { builder, d } = requireArchetypeFixture(drawBedConstruction<BedConstructionBunkContact>("bunk", { thickness: 0.15 }, 4));
  bunkCareBedConstruction(builder, d);
  return builder.build(55, { rests: "wood" });
}

describe("bunkCareBedConstruction", (): void => {
  test("stacks the lower mattress 0.2 m up and the upper 0.91 m over it, inside a 1.57 m frame", (): void => {
    const bed = bunk();
    near(bed.affordance("surface").frame.translation.y, 0.2 + 0.15, "lower top");
    near(bed.affordance("upper").frame.translation.y, 0.2 + 0.91 + 0.15, "upper top");
    near(archetypeExtent(bed, "y").high, 1.57, "frame height");
    near(archetypeExtent(bed, "x").size, 0.97, "overall width");
    near(archetypeExtent(bed, "z").size, 2.06, "overall length");
  });

  test("tops both guardrails 5 in over the thickest 19 cm mattress, the climbing side 15 in short of the foot (16 CFR 1513.3)", (): void => {
    const bed = bunk();
    const top: number = 0.2 + 0.91 + 0.19 + 0.13;
    near(archetypeExtent(bed, "y", ["guard-left"]).high, top, "left guard top");
    near(archetypeExtent(bed, "y", ["guard-right"]).high, top, "right guard top");
    const left = archetypeExtent(bed, "z", ["guard-left"]);
    const right = archetypeExtent(bed, "z", ["guard-right"]);
    near(left.high - right.high, 0.38, "climbing opening");
    near(right.low, left.low, "head ends agree");
    const guard = bed.affordance("guard");
    assert.equal(guard.kind, "bar");
    assert.ok(guard.frame.translation.x < 0, "the continuous guard is the -X one");
    near(guard.length ?? 0, 2.06 - 0.05, "guard length between the post centres");
  });
});
