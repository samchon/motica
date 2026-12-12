import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { createHighChairArchetype } from "./createHighChairArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3, what: string): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${what}: ${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

function box(parts: readonly IAutoMovieModelPart[], id: string) {
  const part = parts.find((candidate) => candidate.id === id);
  assert.ok(part?.transform && part.geometry.type === "primitive" && part.geometry.shape.type === "box", id);
  const { x, y, z } = part.transform.translation;
  const { width, height, depth } = part.geometry.shape;
  return { minX: x - width / 2, maxX: x + width / 2, minY: y - height / 2, maxY: y + height / 2, minZ: z - depth / 2, maxZ: z + depth / 2 };
}

test("frames the seat at the middle of its front edge, up +Y and facing +Z", (): void => {
  for (const seed of [1, 2, 3]) {
    const chair = requireArchetypeFixture(createHighChairArchetype({}, seed));
    const { seatHeight, seatDepth } = chair.dimensions;
    assert.ok(seatHeight !== undefined && seatDepth !== undefined);
    const seat = chair.affordance("seat");
    near(seat.frame.translation, { x: 0, y: seatHeight, z: seatDepth / 2 }, "seat front");
    near(AutoMovieEngineQuaternion.rotateVector(seat.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 1, z: 0 }, "up");
    near(AutoMovieEngineQuaternion.rotateVector(seat.frame.rotation, { x: 0, y: 0, z: 1 }), { x: 0, y: 0, z: 1 }, "facing");
  }
});

test("tops the shell at the seat height and stands the back on its rear edge up to the full height", (): void => {
  for (const seed of [1, 2, 3]) {
    const chair = requireArchetypeFixture(createHighChairArchetype({}, seed));
    const { seatHeight, seatDepth, seatWidth, height } = chair.dimensions;
    assert.ok(seatHeight !== undefined && seatDepth !== undefined && seatWidth !== undefined && height !== undefined);
    const shell = box(chair.parts, "seat");
    const back = box(chair.parts, "back");
    assert.ok(Math.abs(shell.maxY - seatHeight) <= 1e-12);
    assert.ok(Math.abs(back.minY - seatHeight) <= 1e-12 && Math.abs(back.maxY - height) <= 1e-12);
    assert.ok(Math.abs(back.maxZ - shell.minZ) <= 1e-12, "the back stands behind the seat");
    assert.ok(Math.abs(back.maxX - seatWidth / 2) <= 1e-12 && Math.abs(shell.maxX - seatWidth / 2) <= 1e-12);
  }
});

test("splays the four legs to the full footprint, each leg's outer side at its edge", (): void => {
  const chair = requireArchetypeFixture(createHighChairArchetype({}, 5));
  const { width, depth } = chair.dimensions;
  assert.ok(width !== undefined && depth !== undefined);
  const legs = chair.parts.filter((part) => part.id.startsWith("leg-"));
  assert.equal(legs.length, 4);
  for (const leg of legs) {
    assert.ok(leg.transform && leg.geometry.type === "primitive" && leg.geometry.shape.type === "capsule", leg.id);
    const { radius, height } = leg.geometry.shape;
    const along = AutoMovieEngineQuaternion.rotateVector(leg.transform.rotation, { x: 0, y: 1, z: 0 });
    // The capsule's lower end, half its span below its middle along its axis.
    const end: IAutoMovieVector3 = {
      x: leg.transform.translation.x - (along.x * height) / 2,
      y: leg.transform.translation.y - (along.y * height) / 2,
      z: leg.transform.translation.z - (along.z * height) / 2,
    };
    // Its round foot rests on the floor, its outer side on each footprint edge.
    assert.ok(Math.abs(end.y - radius) <= 1e-12, `${leg.id} foot ${end.y}`);
    assert.ok(Math.abs(Math.abs(end.x) + radius - width / 2) <= 1e-12, `${leg.id} side ${end.x}`);
    assert.ok(Math.abs(Math.abs(end.z) + radius - depth / 2) <= 1e-12, `${leg.id} front ${end.z}`);
  }
});
