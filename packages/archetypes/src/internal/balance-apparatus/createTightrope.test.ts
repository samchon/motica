import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createTightrope } from "./createTightrope";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const POST: number = 0.06;

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual}, ${expected} expected`);
}

describe("createTightrope", (): void => {
  test("strings the wire its span long at its height, centred on the origin", (): void => {
    const rope = requireArchetypeFixture(createTightrope({ span: 10, height: 1.5, diameter: 0.02 }, 1));
    near(archetypeExtent(rope, "x", ["wire"]).size, 10, "span");
    near(archetypeExtent(rope, "x", ["wire"]).low + archetypeExtent(rope, "x", ["wire"]).high, 0, "centred");
    near(archetypeExtent(rope, "y", ["wire"]).low + 0.01, 1.5, "height");
  });

  test("stands a post on the floor at each end, just outside the wire and above it", (): void => {
    const rope = requireArchetypeFixture(createTightrope({ span: 10, height: 1.5 }, 2));
    for (const [part, sign] of [["post-left", 1], ["post-right", -1]] satisfies [string, number][]) {
      near(archetypeExtent(rope, "y", [part]).low, 0, `${part} on the floor`);
      assert(archetypeExtent(rope, "y", [part]).high > 1.5, `${part} above the wire`);
      const x = archetypeExtent(rope, "x", [part]);
      near(sign > 0 ? x.low : x.high, sign * 5, `${part} against the wire's end`);
      near(x.size, 2 * POST, `${part} radius`);
    }
  });

  test("walks the wire as a bar over its whole span", (): void => {
    const rope = requireArchetypeFixture(createTightrope({ span: 10, height: 1.5, diameter: 0.02 }, 3));
    const bar = rope.affordance("bar");
    assert.deepEqual(bar.frame.translation, { x: 0, y: 1.5, z: 0 });
    assert.equal(bar.length, 10);
    assert.equal(bar.aperture, 0.02);
  });

  test("refuses a span outside its band", (): void => {
    assertArchetypeRefused(createTightrope({ span: 40 }, 1));
  });
});
