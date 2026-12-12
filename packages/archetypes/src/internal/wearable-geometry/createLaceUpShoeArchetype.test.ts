import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieArchetypeLaceUpShoe } from "../../props/AutoMovieArchetypeLaceUpShoe";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";

/**
 * @evidence contracts/development/common.md#meaningful-documentation The lace enters real rear eyelet bores above the sole.
 * @evidence contracts/development/testing.md#behavioral-verification Checks both eyelet centres, their upper mouths and the sole's table contact.
 * @evidence contracts/development/testing.md#independent-expectations Measures rod placements and radius directly from the generated primitive parts.
 */
test("exposes both lace apertures on the material ring bores", () => {
  const shoe = requireArchetypeFixture(AutoMovieArchetypeLaceUpShoe.create());
  assert.equal(archetypeExtent(shoe, "y", ["sole"]).low, 0);
  for (const [side, key, signedX] of [
    ["left", "laceLeft", 0.025], ["right", "laceRight", -0.025],
  ] as const) {
    const site = shoe.affordance(key);
    const centre = site.frame.translation;
    assert.equal(site.kind, "circular-aperture");
    assert.ok(Math.abs(centre.x - signedX) <= 1e-12);
    assert.ok(Math.abs(centre.z + 0.024) <= 1e-12);
    const ring = shoe.parts.filter(({ id }) => new RegExp(`^${side}-eyelet-1-[0-9]+$`).test(id));
    assert.equal(ring.length, 12);
    for (const part of ring) {
      const geometry = part.geometry;
      assert.ok(geometry.type === "primitive" && geometry.shape.type === "capsule");
      const pin = part.transform?.translation;
      assert.ok(pin !== undefined && site.radius !== undefined);
      const bore = Math.hypot(pin.x - centre.x, pin.z - centre.z) - geometry.shape.radius;
      assert.ok(Math.abs(bore - site.radius) <= 1e-12);
      assert.ok(Math.abs(centre.y - (pin.y + geometry.shape.radius)) <= 1e-12);
    }
  }
});
