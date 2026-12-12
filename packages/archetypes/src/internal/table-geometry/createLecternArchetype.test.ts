import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { createLecternArchetype } from "./createLecternArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const dot = (a: IAutoMovieVector3, b: IAutoMovieVector3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const minus = (a: IAutoMovieVector3, b: IAutoMovieVector3): IAutoMovieVector3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

test("lays the reading surface in one plane from the cabinet's front top edge to the full height at its back", (): void => {
  for (const seed of [1, 2, 3]) {
    const lectern = requireArchetypeFixture(createLecternArchetype({}, seed));
    const { height, depth, slope } = lectern.dimensions;
    assert.ok(height !== undefined && depth !== undefined && slope !== undefined);
    const top = lectern.affordance("top");
    const normal = AutoMovieEngineQuaternion.rotateVector(top.frame.rotation, { x: 0, y: 1, z: 0 });
    const run: number = depth * Math.cos((slope * Math.PI) / 180);
    const back: IAutoMovieVector3 = { x: 0, y: height, z: -run / 2 };
    const front = lectern.affordance("front").frame.translation;
    for (const point of [back, front])
      assert.ok(Math.abs(dot(minus(point, top.frame.translation), normal)) <= 1e-12, `seed ${seed}: ${JSON.stringify(point)}`);
    // The front ledge is the cabinet's top front edge.
    const cabinet = lectern.parts.find((part) => part.id === "cabinet");
    assert.ok(cabinet?.transform && cabinet.geometry.type === "primitive" && cabinet.geometry.shape.type === "box");
    const { height: cabinetHeight, depth: cabinetDepth } = cabinet.geometry.shape;
    assert.ok(Math.abs(front.y - cabinetHeight) <= 1e-12);
    assert.ok(Math.abs(front.z - cabinetDepth / 2) <= 1e-12);
    assert.ok(Math.abs(cabinetDepth - run) <= 1e-12);
  }
});

test("hangs the surface slab below the reading plane, its upper face centred on the top contact", (): void => {
  const lectern = requireArchetypeFixture(createLecternArchetype({}, 4));
  const surface = lectern.parts.find((part) => part.id === "surface");
  assert.ok(surface?.transform && surface.geometry.type === "primitive" && surface.geometry.shape.type === "box");
  const up = AutoMovieEngineQuaternion.rotateVector(surface.transform.rotation, { x: 0, y: surface.geometry.shape.height / 2, z: 0 });
  const face = { x: surface.transform.translation.x + up.x, y: surface.transform.translation.y + up.y, z: surface.transform.translation.z + up.z };
  const top = lectern.affordance("top").frame.translation;
  assert.ok(Math.hypot(face.x - top.x, face.y - top.y, face.z - top.z) <= 1e-12, JSON.stringify(face));
});
