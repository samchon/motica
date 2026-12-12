import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createPoolEdgeArchetype } from "./createPoolEdgeArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** World Aquatics FR 2.3-2.7: the wall 0.3 m above the water, the pool 1.35 m deep, rest ledges 1.2 m down and 0.1 to 0.15 m wide, the platform 0.5 to 0.75 m above the water, 0.5 m square, sloping at most 10 degrees, backstroke grips 0.3 to 0.6 m above the water. */
const PLATFORM: { kind: "startingPlatform"; ledgeWidth: number; platformHeight: number; slope: number; gripHeight: number } = { kind: "startingPlatform", ledgeWidth: 0.12, platformHeight: 0.6, slope: 10, gripHeight: 0.35 };

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

describe("createPoolEdgeArchetype", (): void => {
  test("drops the wall from the deck past the water to the pool's floor", (): void => {
    const edge = requireArchetypeFixture(createPoolEdgeArchetype({ kind: "deckEdge" }, 1));
    near(edge.affordance("water").frame.translation.y, -0.3, "water line");
    near(archetypeExtent(edge, "y", ["wall"]).low, -0.3 - 1.35, "pool floor");
    near(archetypeExtent(edge, "y", ["wall"]).high, 0, "deck");
    near(archetypeExtent(edge, "z", ["wall"]).high, 0, "wall face on the edge line");
  });

  test("sets the rest ledge 1.2 m under the water, standing its width out from the wall", (): void => {
    const edge = requireArchetypeFixture(createPoolEdgeArchetype({ kind: "deckEdge", ledgeWidth: 0.12 }, 1));
    near(archetypeExtent(edge, "y", ["rest-ledge"]).high, -0.3 - 1.2, "ledge top");
    near(archetypeExtent(edge, "z", ["rest-ledge"]).high, 0.12, "ledge width");
    assert.deepEqual(edge.affordance("restLedge").frame.translation.z, 0.12);
  });

  test("gives a deck edge no platform and a starting platform its top, grip and front", (): void => {
    const deck = requireArchetypeFixture(createPoolEdgeArchetype({ kind: "deckEdge" }, 1));
    assert.equal(deck.name, "pool edge");
    assert.equal(deck.affordances.some((affordance) => affordance.id === "platform"), false);
    const block = requireArchetypeFixture(createPoolEdgeArchetype(PLATFORM, 1));
    assert.equal(block.name, "starting platform");
    for (const id of ["platform", "backstrokeGrip", "front"] satisfies ("platform" | "backstrokeGrip" | "front")[]) assert.equal(block.affordance(id).id, id);
  });

  test("puts the front edge on the sloped top half its size ahead of the centre, inside the wall's line", (): void => {
    const block = requireArchetypeFixture(createPoolEdgeArchetype(PLATFORM, 1));
    const platform = block.affordance("platform");
    near(platform.frame.translation.y, -0.3 + 0.6, "top above the water");
    const front = block.affordance("front").frame.translation;
    const offset = AutoMovieEngineVector3.subtract(front, platform.frame.translation);
    const angle: number = (10 * Math.PI) / 180;
    near(AutoMovieEngineVector3.dot(offset, AutoMovieEngineVector3.create(0, Math.cos(angle), Math.sin(angle))), 0, "front on the top plane");
    near(AutoMovieEngineVector3.length(offset), 0.25, "half the top ahead");
    assert(front.y < platform.frame.translation.y, "the top falls toward the water");
    assert(front.z <= 0, "the front stays inside the wall's line");
  });

  test("seats the slab on the pedestal: the pedestal's top meets the slab's underside at the pedestal's middle", (): void => {
    const block = requireArchetypeFixture(createPoolEdgeArchetype(PLATFORM, 1));
    const pedestal = archetypeExtent(block, "y", ["pedestal"]).high;
    const z = archetypeExtent(block, "z", ["pedestal"]);
    const middle: number = (z.low + z.high) / 2;
    const angle: number = (10 * Math.PI) / 180;
    const top: number = 0.3;
    near(pedestal, top - Math.tan(angle) * (middle + 0.25) - 0.04 / Math.cos(angle), "pedestal under the slab");
  });

  test("hangs the backstroke grip at its height above the water, not beyond the wall", (): void => {
    const block = requireArchetypeFixture(createPoolEdgeArchetype(PLATFORM, 1));
    near(block.affordance("backstrokeGrip").frame.translation.y, -0.3 + 0.35, "grip height");
    assert(archetypeExtent(block, "z", ["backstroke-grip"]).high <= 1e-12, "grip within the wall");
  });
});
