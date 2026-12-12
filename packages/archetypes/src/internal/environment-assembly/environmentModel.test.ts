import assert from "node:assert/strict";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { test } from "vitest";
import type { IAutoMovieEnvironmentModule, IAutoMovieModel, IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { environmentModel } from "./environmentModel";

const s: number = Math.SQRT1_2;
const CONTEXT: IAutoMovieEnvironmentModule.IContext = {
  id: "yard/shed",
  seed: undefined,
  frame: {
    translation: { x: 4, y: 0, z: 1 },
    rotation: { x: 0, y: s, z: 0, w: s },
    scale: { x: 1, y: 1, z: 1 },
  },
  anchor: (id: string) => {
    throw new Error(`no anchor ${id}`);
  },
};
const MODEL: IAutoMovieModel = {
  id: "shed",
  name: null,
  origin: "generated",
  parts: [],
  skeleton: null,
  body: null,
  materials: [],
  asset: null,
};
const DOOR: IAutoMovieTransform = {
  translation: { x: 0, y: 0, z: 1.5 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

test("stages the model under the occurrence id at the occurrence frame", (): void => {
  const result = requireArchetypeFixture(environmentModel({ model: MODEL })(CONTEXT));
  assert.deepEqual(result.models, [{ ...MODEL, id: "yard/shed" }]);
  assert.equal(MODEL.id, "shed");
  assert.deepEqual(result.set, [{ node: "yard/shed", model: "yard/shed", position: CONTEXT.frame.translation, rotation: CONTEXT.frame.rotation }]);
  assert.equal("anchors" in result || "spaces" in result || "props" in result, false);
});

test("composes each local anchor with the occurrence frame", (): void => {
  const result = requireArchetypeFixture(environmentModel({ model: MODEL, anchors: { door: DOOR } })(CONTEXT));
  assert.deepEqual(result.anchors?.door, AutoMovieArchetypeFrame.compose(CONTEXT.frame, DOOR));
  // A quarter turn about +Y carries local (0, 0, 1.5) to (1.5, 0, 0).
  const at = result.anchors?.door?.translation;
  assert.ok(at && Math.abs(at.x - 5.5) <= 1e-12 && Math.abs(at.z - 1) <= 1e-12, JSON.stringify(at));
});

test("refuses an anchor that is not a rigid frame, naming it", (): void => {
  const result = environmentModel({ model: MODEL, anchors: { door: { ...DOOR, scale: { x: 2, y: 1, z: 1 } } } })(CONTEXT);
  assert.ok(!result.success);
  assert.match(result.errors[0]!.reason, /^yard\/shed\.anchors\["door"\]\.scale: environment frames require unit scale$/);
  assert.equal(result.value?.models?.[0]?.id, "yard/shed");
  assert.equal(result.value?.anchors?.door, undefined);
});

test("binds a prop record to the staged node and model", (): void => {
  const [prop] = requireArchetypeFixture(environmentModel({ model: MODEL, prop: { articulation: null } })(CONTEXT)).props ?? [];
  assert.ok(prop);
  assert.equal(prop.node, "yard/shed");
  assert.equal(prop.model.id, "yard/shed");
});
