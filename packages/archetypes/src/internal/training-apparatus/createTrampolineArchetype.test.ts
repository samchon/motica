import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createTrampolineArchetype } from "./createTrampolineArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** FIG Apparatus Norms, the trampoline: a frame 5.05 m by 2.91 m, its bed 4.28 m by 2.14 m, 1.155 m above the floor. */
const FIG = { frame: { length: 5.05, width: 2.91 }, bed: { length: 4.28, width: 2.14 }, height: 1.155 };
const RAIL: number = 0.035;

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

describe("createTrampolineArchetype", (): void => {
  test("spans the FIG bed and frames it with rails on the norm's frame", (): void => {
    const trampoline = requireArchetypeFixture(createTrampolineArchetype({ height: FIG.height }, 1));
    near(archetypeExtent(trampoline, "x", ["bed"]).size, FIG.bed.width, "bed width");
    near(archetypeExtent(trampoline, "z", ["bed"]).size, FIG.bed.length, "bed length");
    // Each rail's axis lies on the frame's outline.
    near(archetypeExtent(trampoline, "x", ["rail-left", "rail-right"]).size - 2 * RAIL, FIG.frame.width, "frame width");
    near(archetypeExtent(trampoline, "z", ["rail-front", "rail-back"]).size - 2 * RAIL, FIG.frame.length, "frame length");
  });

  test("tops the bed at the drawn height on four legs from the floor", (): void => {
    const trampoline = requireArchetypeFixture(createTrampolineArchetype({ height: 0.9 }, 2));
    near(archetypeExtent(trampoline, "y", ["bed"]).high, 0.9, "bed top");
    for (const leg of ["leg-1", "leg-2", "leg-3", "leg-4"]) {
      near(archetypeExtent(trampoline, "y", [leg]).low, 0, `${leg} on the floor`);
      near(archetypeExtent(trampoline, "y", [leg]).high, 0.9, `${leg} to the rails`);
    }
    const bed = trampoline.affordance("bed");
    assert.deepEqual(bed.frame.translation, { x: 0, y: 0.9, z: 0 });
    assert.equal(bed.width, FIG.bed.width);
    assert.equal(bed.depth, FIG.bed.length);
  });

  test("draws its height between a backyard bed and the norm's 1.155 m", (): void => {
    for (let seed: number = 0; seed < 20; ++seed) {
      const top: number = archetypeExtent(requireArchetypeFixture(createTrampolineArchetype({}, seed)), "y", ["bed"]).high;
      assert(top >= 0.6 - 1e-12 && top <= FIG.height + 1e-12, `seed ${seed} height ${top}`);
    }
  });
});
