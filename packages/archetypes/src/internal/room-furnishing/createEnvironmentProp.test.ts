import assert from "node:assert/strict";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { test } from "vitest";
import type { IAutoMovieEnvironmentModule, IAutoMovieModel } from "@automovie/interface";

import { createEnvironmentProp } from "./createEnvironmentProp";

const s: number = Math.SQRT1_2;
// The occurrence stands at (2, 0, 0), turned a quarter about +Y.
const CONTEXT: IAutoMovieEnvironmentModule.IContext = {
  id: "room/lamp",
  seed: undefined,
  frame: {
    translation: { x: 2, y: 0, z: 0 },
    rotation: { x: 0, y: s, z: 0, w: s },
    scale: { x: 1, y: 1, z: 1 },
  },
  anchor: (id: string) => {
    throw new Error(`no anchor ${id}`);
  },
};
const LAMP: IAutoMovieModel = {
  id: "lamp",
  name: null,
  origin: "generated",
  parts: [],
  skeleton: null,
  body: null,
  materials: [],
  asset: null,
  affordances: [
    {
      id: "switch",
      kind: "button",
      frame: { translation: { x: 0, y: 1, z: 0.5 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
      extent: null,
    },
  ],
};

test("names every model affordance as an anchor, carried by the occurrence's frame", (): void => {
  const result = requireArchetypeFixture(createEnvironmentProp({ model: LAMP })(CONTEXT));
  const at = result.anchors?.switch?.translation;
  assert.ok(at);
  // A quarter turn about +Y carries local (0, 1, 0.5) to (0.5, 1, 0).
  for (const [axis, expected] of [["x", 2.5], ["y", 1], ["z", 0]] satisfies ["x" | "y" | "z", number][])
    assert.ok(Math.abs(at[axis] - expected) <= 1e-12, `${axis}: ${at[axis]}`);
});

test("gives the staged node, model and prop spec the one occurrence id", (): void => {
  const result = requireArchetypeFixture(createEnvironmentProp({ model: LAMP })(CONTEXT));
  assert.deepEqual(result.models?.map(({ id }) => id), ["room/lamp"]);
  assert.deepEqual(result.set?.map(({ node, model }) => [node, model]), [["room/lamp", "room/lamp"]]);
  assert.deepEqual(result.props?.map(({ node, model }) => [node, model.id]), [["room/lamp", "room/lamp"]]);
});

test("declares no articulation, placement or model reference unless given", (): void => {
  const [bare] = requireArchetypeFixture(createEnvironmentProp({ model: LAMP })(CONTEXT)).props ?? [];
  assert.ok(bare);
  assert.equal(bare.articulation, null);
  assert.equal("placement" in bare, false);
  assert.equal("modelRef" in bare, false);
  const [given] = requireArchetypeFixture(createEnvironmentProp({ model: { ...LAMP, affordances: null }, modelRef: "lamp.glb" })(CONTEXT)).props ?? [];
  assert.ok(given);
  assert.equal(given.modelRef, "lamp.glb");
});

test("offers no anchors for a model without affordances", (): void => {
  assert.equal(requireArchetypeFixture(createEnvironmentProp({ model: { ...LAMP, affordances: null } })(CONTEXT)).anchors, undefined);
});
