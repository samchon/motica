import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createBookArchetype } from "./createBookArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createBookArchetype", (): void => {
  test("closes the covers and one leaf into the drawn thickness, the leaf between them", (): void => {
    for (const seed of [0, 1, 2]) {
      const book = requireArchetypeFixture(createBookArchetype({}, seed));
      const y = archetypeExtent(book, "y");
      const back = archetypeExtent(book, "y", ["back"]);
      const leaf = archetypeExtent(book, "y", ["leaf"]);
      const front = archetypeExtent(book, "y", ["front"]);
      assert.ok(Math.abs(y.low) <= 1e-12);
      assert.ok(Math.abs(leaf.low - back.high) <= 1e-12 && Math.abs(front.low - leaf.high) <= 1e-12, "stacked without gap or overlap");
      assert.ok(Math.abs(front.high - y.high) <= 1e-12);
      assert.ok(Math.abs(book.affordance("face").frame.translation.y - y.high) <= 1e-12);
    }
  });

  test("hinges the front cover and the leaf on the -X spine, held there and turned from the +X edge", (): void => {
    const book = requireArchetypeFixture(createBookArchetype({ width: 0.13, length: 0.2, thickness: 0.02 }, 1));
    const x = archetypeExtent(book, "x");
    assert.ok(Math.abs(book.affordance("hinge").frame.translation.x - x.low) <= 1e-12);
    assert.ok(Math.abs(book.affordance("page").frame.translation.x - x.low) <= 1e-12);
    assert.ok(Math.abs(book.affordance("grip").frame.translation.x - x.low) <= 1e-12);
    assert.equal(book.affordance("grip").aperture, 0.02);
    const leaf = archetypeExtent(book, "y", ["leaf"]);
    const edge = book.affordance("page-edge");
    assert.ok(Math.abs(edge.frame.translation.x - x.high) <= 1e-12);
    assert.ok(Math.abs(edge.frame.translation.y - (leaf.low + leaf.high) / 2) <= 1e-12);
    assert.equal(edge.rides, "page");
    assert.equal(book.affordance("face").rides, "hinge");
  });
});
