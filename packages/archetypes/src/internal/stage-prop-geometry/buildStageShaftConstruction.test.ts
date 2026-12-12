import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMoviePrimitiveShape } from "@automovie/interface";

import { isArchetypeError } from "../seeded-parameters/isArchetypeError";
import { buildStageShaftConstruction } from "./buildStageShaftConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function prop(height: number | undefined, ratio: number) {
  return requireArchetypeFixture(buildStageShaftConstruction("pike", height === undefined ? {} : { height }, 1, ratio, (builder, h, top, radius): void => {
    builder.ball("ornament", radius, AutoMovieEngineVector3.create(0, h + top, 0));
  }));
}

function solid(archetype: ReturnType<typeof prop>, id: string) {
  const part = archetype.parts.find((candidate): boolean => candidate.id === id);
  if (part?.geometry.type !== "primitive" || part.transform === null) assert.fail(id);
  return { shape: part.geometry.shape, at: part.transform.translation };
}

/** The radius of a rounded primitive. */
function radius(shape: IAutoMoviePrimitiveShape, id: string): number {
  if (shape.type === "box" || shape.type === "plane") assert.fail(id);
  return shape.radius;
}

test("stands the shaft to its share of the silhouette's display height unless a height is given", (): void => {
  const pike = prop(undefined, 0.8);
  assert.equal(pike.dimensions.height, 1.95);
  assert.deepEqual(solid(pike, "ornament").at, { x: 0, y: 1.95 + 0.8 * 1.95, z: 0 });
  const short = prop(1.2, 0.5);
  assert.equal(short.dimensions.height, 1.2);
  assert.deepEqual(solid(short, "ornament").at, { x: 0, y: 1.2 + 0.6, z: 0 });
});

test("thins the shaft to 3% of a short prop's height, capping it at 2 cm", (): void => {
  assert.equal(radius(solid(prop(1.2, 0.8), "shaft").shape, "shaft"), 0.02);
  assert.ok(Math.abs(radius(solid(prop(0.6, 0.8), "shaft").shape, "shaft") - 0.018) <= 1e-17);
});

test("holds the grip at the shaft's middle over 22% of the height, at most 14 cm, and weighs 0.2 kg", (): void => {
  for (const [height, length] of [[0.6, 0.132], [1.2, 0.14]]) {
    const grip = prop(height, 0.5).affordance("grip");
    assert.ok(Math.abs(grip.frame.translation.y - height / 4) <= 1e-15);
    assert.ok(Math.abs((grip.length ?? Number.NaN) - length) <= 1e-15);
  }
  assert.equal(prop(1.2, 0.5).properties.mass, 0.2);
});

test("refuses a given height outside the authored 0.55-2.4 m scale", (): void => {
  for (const height of [0.5, 2.5]) assert.throws((): unknown => prop(height, 0.8), isArchetypeError, `${height}`);
});
