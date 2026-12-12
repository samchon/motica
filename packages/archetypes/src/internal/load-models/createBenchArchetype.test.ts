import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";

import { createBenchArchetype } from "./createBenchArchetype";
import { BENCH_LEG } from "./BENCH_LEG";
import { BENCH_PAD } from "./BENCH_PAD";
import { BENCH_SEAT } from "./BENCH_SEAT";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const ROUNDING: number = 1e-12;

test("stands its legs from the floor to the pad's underside, inside the pad's footprint", (): void => {
  for (const seed of [0, 1, 7]) {
    const model = requireArchetypeFixture(createBenchArchetype({ kind: "flat" }, seed));
    const { length, width, height } = model.dimensions;
    assert.ok(length !== undefined && width !== undefined && height !== undefined);
    const legs = model.parts.filter(({ id }) => id.startsWith("leg-"));
    assert.deepEqual(legs.map(({ id }) => id), ["leg-left-front", "leg-left-back", "leg-right-front", "leg-right-back"]);
    for (const part of legs) {
      assert.ok(part.geometry.type === "primitive" && part.geometry.shape.type === "cylinder" && part.transform);
      const half = AutoMovieEngineQuaternion.rotateVector(part.transform.rotation, { x: 0, y: part.geometry.shape.height / 2, z: 0 });
      const { x, y, z } = part.transform.translation;
      assert.ok(Math.abs(Math.min(y - half.y, y + half.y)) <= ROUNDING, part.id);
      assert.ok(Math.abs(Math.max(y - half.y, y + half.y) - (height - BENCH_PAD)) <= ROUNDING, part.id);
      assert.ok(Math.abs(x) + BENCH_LEG <= width / 2 + ROUNDING && Math.abs(z) <= length / 2, part.id);
    }
  }
});

test("puts the seat at the pad's top and front end, the surface over the whole pad", (): void => {
  const model = requireArchetypeFixture(createBenchArchetype({ kind: "flat", length: 1.26, height: 0.44 }, 2));
  const seat = model.affordances.find(({ id }) => id === "seat");
  const surface = model.affordances.find(({ id }) => id === "surface");
  assert.ok(seat && surface);
  assert.ok(Math.abs(seat.frame.translation.y - 0.44) <= ROUNDING);
  assert.ok(Math.abs(seat.frame.translation.z + BENCH_SEAT / 2 - 0.63) <= ROUNDING);
  assert.equal(surface.depth, 1.26);
});

test("refuses a pad height outside the rule's band", (): void => {
  assertArchetypeRefused(createBenchArchetype({ kind: "flat", height: 0.5 }, 2), { archetype: "bench", axis: "height", value: 0.5 });
});
