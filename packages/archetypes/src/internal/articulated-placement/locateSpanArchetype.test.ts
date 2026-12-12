import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieModelPart, IAutoMovieTransform } from "@automovie/interface";

import { locateSpanArchetype } from "./locateSpanArchetype";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** A quarter turn about +Y carries local +X to world -Z. */
const QUARTER: IAutoMovieTransform = {
  translation: { x: 1, y: 2, z: 3 },
  rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
  scale: { x: 1, y: 1, z: 1 },
};
const PARTS: IAutoMovieModelPart[] = [
  {
    id: "post",
    name: null,
    geometry: { type: "primitive", shape: { type: "sphere", radius: 0.1 } },
    material: null,
    attachedBone: null,
    transform: QUARTER,
  },
  {
    id: "base",
    name: null,
    geometry: { type: "primitive", shape: { type: "sphere", radius: 0.1 } },
    material: null,
    attachedBone: null,
    transform: null,
  },
];
const AFFORDANCES: IAutoMovieAffordance[] = [{ id: "ring", kind: "hook", extent: null, frame: QUARTER }];

test("places a part end by its carrier's current frame", (): void => {
  const point = requireArchetypeFixture(locateSpanArchetype("rig", { type: "part", part: "post", at: { x: 1, y: 0, z: 0 } }, PARTS, AFFORDANCES));
  assert.ok(Math.abs(point.x - 1) <= 1e-12 && Math.abs(point.y - 2) <= 1e-12 && Math.abs(point.z - 2) <= 1e-12);
  // A carrier without a transform stands at the model origin.
  assert.deepEqual(requireArchetypeFixture(locateSpanArchetype("rig", { type: "part", part: "base", at: { x: 0.5, y: 1, z: -2 } }, PARTS, AFFORDANCES)), {
    x: 0.5,
    y: 1,
    z: -2,
  });
});

test("takes an affordance end at the affordance's origin, as a copy", (): void => {
  const point = requireArchetypeFixture(locateSpanArchetype("rig", { type: "affordance", affordance: "ring" }, PARTS, AFFORDANCES));
  assert.deepEqual(point, QUARTER.translation);
  assert.notEqual(point, QUARTER.translation);
});

test("refuses an end on a part or an affordance the model lacks, listing what it has", (): void => {
  assertArchetypeRefused(locateSpanArchetype("rig", { type: "part", part: "mast", at: { x: 0, y: 0, z: 0 } }, PARTS, AFFORDANCES), {
    domain: "archetype",
    kind: "parameter",
    axis: "span",
    value: "mast",
    feasible: { kind: "alternatives", values: ["post", "base"] },
  });
  assertArchetypeRefused(locateSpanArchetype("rig", { type: "affordance", affordance: "cleat" }, PARTS, AFFORDANCES), {
    domain: "archetype",
    kind: "affordance",
    axis: "span",
    value: "cleat",
    feasible: { kind: "alternatives", values: ["ring"] },
  });
});
