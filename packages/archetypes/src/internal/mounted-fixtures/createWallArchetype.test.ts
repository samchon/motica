import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieModelPart } from "@automovie/interface";

import type { AutoMovieArchetypeWall } from "../../architecture/AutoMovieArchetypeWall";
import { WALL_MASONRY_MODULE } from "./WALL_MASONRY_MODULE";
import { createWallArchetype } from "./createWallArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

test("puts the front surface halfway up, half a thickness out and facing +Z", (): void => {
  for (const [height, length, thickness] of [
    [0.8, 2, 0.3],
    [1, 2, 0.3],
  ] satisfies [number, number, number][]) {
    const face = requireArchetypeFixture(createWallArchetype({ kind: "low", height, length, thickness })).affordance("face");
    assert.equal(face.kind, "surface");
    assert.equal(face.width, length);
    assert.equal(face.depth, height);
    assert.deepEqual(face.frame.translation, { x: 0, y: height / 2, z: thickness / 2 });
    const normal = AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 0, y: 1, z: 0 });
    assert.ok(Math.hypot(normal.x, normal.y, normal.z - 1) <= 1e-12);
  }
});

/** A full wall with a breach four courses high in its middle, 1.65 m at the top. */
const BREACHING = {
  kind: "full",
  height: 2.5,
  length: 2.4384,
  thickness: 0.2,
  breach: { centre: 0, bottom: 0.8, width: 0.9, height: 0.85 },
  fractureEnergy: 2000,
} satisfies AutoMovieArchetypeWall.IParams;

/** A laid box's face rectangle and depth, from its own geometry and translation. */
const rectangle = (part: IAutoMovieModelPart): { left: number; right: number; low: number; high: number; depth: number } => {
  assert.ok(part.geometry.type === "primitive" && part.geometry.shape.type === "box" && part.transform);
  const { width, height, depth } = part.geometry.shape;
  const { x, y } = part.transform.translation;
  return { left: x - width / 2, right: x + width / 2, low: y - height / 2, high: y + height / 2, depth };
};

test("lays a breaking wall in half-bond courses that tile its face, each breached block a fragment", (): void => {
  const wall = requireArchetypeFixture(createWallArchetype(BREACHING));
  const { length, height, thickness } = BREACHING;
  const faces = wall.parts.map(rectangle);
  for (const box of faces) {
    assert.ok(box.left >= -length / 2 - 1e-12 && box.right <= length / 2 + 1e-12);
    assert.ok(box.low >= -1e-12 && box.high <= height + 1e-12);
    assert.ok(Math.abs(box.depth - thickness) <= 1e-12);
  }
  const area = faces.reduce((sum, box): number => sum + (box.right - box.left) * (box.high - box.low), 0);
  assert.ok(Math.abs(area - length * height) <= 1e-9);
  faces.forEach((a, i): void =>
    faces.slice(i + 1).forEach((b): void => {
      const across: number = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const up: number = Math.min(a.high, b.high) - Math.max(a.low, b.low);
      assert.ok(across <= 1e-12 || up <= 1e-12, "parts overlap");
    }),
  );
  const momentum = { x: 0, y: 0, z: -400 };
  assert.equal(requireArchetypeFixture(wall.broken({ energy: 1999.9, momentum })), null);
  const pieces: ReturnType<typeof wall.broken>["value"] = requireArchetypeFixture(wall.broken({ energy: 2000, momentum }));
  assert.ok(pieces !== null && pieces.remainder !== null);
  // Courses 4 to 7 have their middles inside the breach: two blocks in each even course, three in each odd one.
  assert.equal(pieces.fragments.length, 10);
  const { breach } = BREACHING;
  const blocks = pieces.fragments.map((piece) => {
    assert.equal(piece.archetype.parts.length, 1);
    return rectangle(piece.archetype.parts[0]!);
  });
  for (const block of blocks) {
    assert.ok(Math.abs((block.left + block.right) / 2 - breach.centre) <= breach.width / 2);
    assert.ok((block.low + block.high) / 2 >= breach.bottom && (block.low + block.high) / 2 <= breach.bottom + breach.height);
    assert.ok(Math.abs(block.right - block.left - WALL_MASONRY_MODULE.length) <= 1e-12);
    assert.ok(Math.abs(block.high - block.low - WALL_MASONRY_MODULE.height) <= 1e-12);
  }
  // Each course's head joints fall over the middles of the blocks below.
  for (const lower of blocks)
    for (const upper of blocks.filter((block) => Math.abs(block.low - lower.high) <= 1e-12)) {
      const shift: number = (upper.left - lower.left) / (WALL_MASONRY_MODULE.length / 2);
      assert.ok(Math.abs(Math.abs(shift % 2) - 1) <= 1e-9);
    }
  assert.equal(pieces.remainder.parts.length + blocks.length, wall.parts.length);
});

test("keeps a wall without a breach one slab that does not break", (): void => {
  const wall = requireArchetypeFixture(createWallArchetype({ kind: "low" }, 5));
  assert.deepEqual(wall.parts.map((part): string => part.id), ["wall"]);
  assert.equal(requireArchetypeFixture(wall.broken({ energy: 1e6, momentum: { x: 0, y: 0, z: -400 } })), null);
});

test("refuses a breach without its calibration, a calibration that is not positive, and a breach off the face or holding no block", (): void => {
  const { breach, fractureEnergy, ...whole } = BREACHING;
  for (const energy of [0, -1, Infinity, NaN])
    assertArchetypeRefused(createWallArchetype({ ...BREACHING, fractureEnergy: energy }), { axis: "fractureEnergy" });
  assertArchetypeRefused(createWallArchetype({ ...whole, breach }), { axis: "fractureEnergy" });
  assertArchetypeRefused(createWallArchetype({ ...whole, fractureEnergy }), { axis: "breach" });
  for (const off of [
    { ...breach, bottom: -0.1 },
    { ...breach, bottom: 2, height: 0.6 },
    { ...breach, centre: 1, width: 0.5 },
    { ...breach, width: 0 },
    { ...breach, height: NaN },
    // Below the first course's middle, so no block's centre lies inside.
    { ...breach, bottom: 0, height: 0.05 },
  ])
    assertArchetypeRefused(createWallArchetype({ ...BREACHING, breach: off }), { axis: "breach" });
});
