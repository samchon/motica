import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieModelPart } from "@automovie/interface";

import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { liftShaftParts } from "./liftShaftParts";

const SHAFT = { thickness: 0.2, width: 2.4, height: 9, openings: [], centerY: 4.5, front: 1.1, back: -1.3, material: "concrete" };

function box(parts: readonly IAutoMovieModelPart[], id: string) {
  const part = parts.find((candidate) => candidate.id === id);
  assert.ok(part?.transform && part.geometry.type === "primitive" && part.geometry.shape.type === "box", id);
  const { x, y, z } = part.transform.translation;
  const { width, height, depth } = part.geometry.shape;
  return { minX: x - width / 2, maxX: x + width / 2, minY: y - height / 2, maxY: y + height / 2, minZ: z - depth / 2, maxZ: z + depth / 2 };
}

const close = (a: number, b: number, what: string): void => assert.ok(Math.abs(a - b) <= 1e-12, `${what}: ${a} is not ${b}`);

test("closes the shaft: the side walls run between the plates and hold its full width", (): void => {
  const parts = requireArchetypeFixture(liftShaftParts(SHAFT));
  assert.deepEqual(parts.map(({ id }) => id), ["front", "back", "side--1", "side-1"]);
  const back = box(parts, "back");
  close(back.minZ, -1.3, "back outer face");
  close(back.maxZ, -1.1, "back inner face");
  const front = parts[0];
  assert.ok(front?.transform);
  close(front.transform.translation.z + 0.1, 1.1, "front outer face");
  for (const [id, side] of [["side--1", -1], ["side-1", 1]] satisfies [string, number][]) {
    const wall = box(parts, id);
    close(wall.minZ, back.maxZ, `${id} meets the back plate`);
    close(wall.maxZ, 1.1 - 0.2, `${id} meets the front plate`);
    close(side > 0 ? wall.maxX : wall.minX, (side * 2.4) / 2, `${id} outer face`);
    close(wall.minY, 0, `${id} foot`);
    close(wall.maxY, 9, `${id} top`);
  }
});

test("builds the front wall as a mesh filling the shaft's width and height, a plate thick", (): void => {
  const [front] = requireArchetypeFixture(liftShaftParts(SHAFT));
  assert.ok(front?.transform && front.geometry.type === "mesh");
  const { positions } = front.geometry.mesh;
  const axis = (k: number): number[] => positions.filter((_, i) => i % 3 === k);
  const span = (values: number[]): number => Math.max(...values) - Math.min(...values);
  close(span(axis(0)), 2.4, "width");
  close(span(axis(1)), 9, "height");
  close(span(axis(2)), 0.2, "thickness");
  // Its outer face lies on the shaft's front plane.
  close(front.transform.translation.z + Math.max(...axis(2)), 1.1, "front plane");
});
