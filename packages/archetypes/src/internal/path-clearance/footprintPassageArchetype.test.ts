import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieModel, IAutoMovieModelPart } from "@automovie/interface";

import { footprintPassageArchetype } from "./footprintPassageArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const model = (parts: IAutoMovieModelPart[], name: string | null): IAutoMovieModel => ({
  id: "crate-1",
  name,
  origin: "generated",
  parts,
  skeleton: null,
  body: null,
  materials: [],
  asset: null,
});
// A 2 m by 1 m by 4 m box whose corner stands at the origin.
const BOX: IAutoMovieModelPart = {
  id: "body",
  name: null,
  geometry: { type: "primitive", shape: { type: "box", width: 2, height: 1, depth: 4 } },
  material: null,
  attachedBone: null,
  transform: { translation: { x: 1, y: 0.5, z: 2 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
};

test("outlines the rest extent's floor rectangle counter-clockwise, with no radius", (): void => {
  const footprint = requireArchetypeFixture(footprintPassageArchetype(model([BOX], "crate")));
  assert.deepEqual(footprint.outline, [
    { x: 0, y: 0, z: 0 },
    { x: 2, y: 0, z: 0 },
    { x: 2, y: 0, z: 4 },
    { x: 0, y: 0, z: 4 },
  ]);
  assert.equal(footprint.radius, 0);
});

test("refuses a model with nothing to measure, under its name or else its id", (): void => {
  for (const name of ["crate", null]) {
    const result = footprintPassageArchetype(model([], name));
    assert.equal(result.success, false);
    const [error] = result.errors;
    assert.equal(error?.domain, "archetype");
    assert.equal(error?.archetype, name ?? "crate-1");
    assert.equal(error?.axis, "model");
    assert.equal(error?.value, "crate-1");
  }
});
