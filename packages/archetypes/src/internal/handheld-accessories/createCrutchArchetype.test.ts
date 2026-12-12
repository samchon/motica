import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createCrutchArchetype } from "./createCrutchArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const INCH: number = 0.0254;

describe("createCrutchArchetype", (): void => {
  test("puts the handle at the drawn height and the cuff 9 inches above it, on a tip at the floor", (): void => {
    for (const height of [29.8 * INCH, 34 * INCH, 38 * INCH]) {
      const crutch = requireArchetypeFixture(createCrutchArchetype({ height }));
      const grip = crutch.affordance("grip");
      assert.ok(Math.abs(grip.frame.translation.y - height) <= 1e-12);
      assert.ok(Math.abs((grip.length ?? 0) - 4.25 * INCH) <= 1e-12, "a 4.25 inch handle");
      assert.ok(Math.abs((grip.aperture ?? 0) - 1.5 * INCH) <= 1e-12, "1.5 inches across");
      const cuff = archetypeExtent(crutch, "y", ["cuff-1", "cuff-2", "cuff-3", "cuff-4"]);
      assert.ok(Math.abs((cuff.low + cuff.high) / 2 - (height + 9 * INCH)) <= 1e-12);
      assert.ok(Math.abs(archetypeExtent(crutch, "y").low) <= 1e-12);
      assert.equal(crutch.affordance("tip").frame.translation.y, 0);
    }
  });

  test("closes the cuff behind the arm and leaves it open toward the handle side", (): void => {
    const crutch = requireArchetypeFixture(createCrutchArchetype({}, 2));
    const chords: string[] = ["cuff-1", "cuff-2", "cuff-3", "cuff-4"];
    const z = archetypeExtent(crutch, "z", chords);
    const x = archetypeExtent(crutch, "x", chords);
    const post = archetypeExtent(crutch, "z", ["cuffPost"]);
    assert.ok(z.low >= post.low - 1e-12, "the chords run from the post toward +Z, not behind it");
    assert.ok(Math.abs(x.low + x.high) <= 1e-12, "a half ring symmetric about the shaft");
    assert.ok(x.size > z.size, "wider than deep: half a ring");
  });

  test("refuses a handle height outside 29.8 to 38 inches", (): void => {
    assertArchetypeRefused(createCrutchArchetype({ height: 40 * INCH }), { axis: "height" });
  });
});
