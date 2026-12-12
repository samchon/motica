import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { createKerb } from "./createKerb";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const ROUNDING: number = 1e-12;

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3): void {
  assert.ok(actual !== undefined && Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= ROUNDING, JSON.stringify(actual));
}

test("stands the block on the ground with its back at the origin and its front toward +Z", (): void => {
  const step = requireArchetypeFixture(createKerb({ kind: "step", length: 1, height: 0.196, depth: 0.254, mass: 60 }));
  const [block] = step.parts;
  assert.ok(block?.geometry.type === "primitive" && block.geometry.shape.type === "box" && block.transform !== null);
  assert.deepEqual([block.geometry.shape.width, block.geometry.shape.height, block.geometry.shape.depth], [1, 0.196, 0.254]);
  near(block.transform.translation, { x: 0, y: 0.098, z: 0.127 });
  assert.equal(step.body?.mass, 60);
});

test("lands a foot on the top face and clears the top's front edge along +X", (): void => {
  const kerb = requireArchetypeFixture(createKerb({ kind: "kerb", height: 0.12 }));
  const top = kerb.affordances.find(({ id }) => id === "top");
  const edge = kerb.affordances.find(({ id }) => id === "edge");
  assert.ok(top !== undefined && edge !== undefined);
  // The kerb band fixes the HB2 unit at 0.915 m long and 0.125 m deep.
  near(top.frame.translation, { x: 0, y: 0.12, z: 0.0625 });
  assert.equal(top.width, 0.915);
  assert.equal(top.depth, 0.125);
  near(edge.frame.translation, { x: 0, y: 0.12, z: 0.125 });
  near(AutoMovieEngineQuaternion.rotateVector(edge.frame.rotation, { x: 1, y: 0, z: 0 }), { x: 1, y: 0, z: 0 });
  near(AutoMovieEngineQuaternion.rotateVector(edge.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 1, z: 0 });
  assert.equal(edge.length, 0.915);
});

test("refuses a fixed dimension outside its kind's band", (): void => {
  assertArchetypeRefused(createKerb({ kind: "kerb", height: 0.2 }), { archetype: "kerb", axis: "height", value: 0.2 });
});
