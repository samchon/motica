import assert from "node:assert/strict";
import { test } from "vitest";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { createTrackedPath } from "./createTrackedPath";
import { createTrackedRails } from "./createTrackedRails";

const OPEN = requireArchetypeFixture(createTrackedPath({
  points: [
    { x: 0, y: 1, z: 0 },
    { x: 0, y: 1, z: 10 },
    { x: 6, y: 1, z: 16 },
  ],
}));
const LOOP = requireArchetypeFixture(createTrackedPath({
  points: [
    { x: 0, y: 1, z: 0 },
    { x: 10, y: 1, z: 0 },
    { x: 10, y: 1, z: 10 },
    { x: 0, y: 1, z: 10 },
  ],
  closed: true,
}));

function mesh(rails: ReturnType<typeof createTrackedRails>, id: string): { positions: number[]; indices: number[] } {
  const part = rails.parts.find((candidate) => candidate.id === id);
  assert.ok(part?.geometry.type === "mesh", id);
  const { positions, indices } = part.geometry.mesh;
  assert.ok(indices !== null, id);
  return { positions: [...positions], indices: [...indices] };
}

test("sweeps a four-corner rail along every station, closing an open run with end caps", (): void => {
  const rails = createTrackedRails("ride/rails", OPEN, 1.2);
  assert.deepEqual(rails.parts.map(({ id }) => id), ["right", "left"]);
  const stations = OPEN.stations.length;
  for (const id of ["right", "left"]) {
    const { positions, indices } = mesh(rails, id);
    assert.equal(positions.length, 3 * 4 * stations);
    // Four quads of two triangles per span, plus two two-triangle caps.
    assert.equal(indices.length, 3 * (8 * (stations - 1) + 4));
    assert.ok(indices.every((index) => index >= 0 && index < 4 * stations));
  }
});

test("joins a closed loop's last station to its first, without caps or a repeated station", (): void => {
  const stations = LOOP.stations.length - 1;
  const { positions, indices } = mesh(createTrackedRails("ride/rails", LOOP, 1.2), "left");
  assert.equal(positions.length, 3 * 4 * stations);
  assert.equal(indices.length, 3 * 8 * stations);
  assert.ok(indices.includes(0) && indices.includes(4 * (stations - 1)));
});

test("stands the rails a gauge apart, each centred half a gauge off the path", (): void => {
  const rails = createTrackedRails("ride/rails", OPEN, 1.2);
  const first = (id: string): { x: number; y: number; z: number } => {
    const { positions } = mesh(rails, id);
    // The first station's four corners average to the rail's centre line, 0.06 m below its top.
    const corners = [0, 1, 2, 3].map((k) => ({ x: positions[3 * k] ?? NaN, y: positions[3 * k + 1] ?? NaN, z: positions[3 * k + 2] ?? NaN }));
    return {
      x: corners.reduce((sum, { x }) => sum + x, 0) / 4,
      y: corners.reduce((sum, { y }) => sum + y, 0) / 4,
      z: corners.reduce((sum, { z }) => sum + z, 0) / 4,
    };
  };
  const right = first("right");
  const left = first("left");
  assert.ok(Math.abs(Math.hypot(right.x - left.x, right.y - left.y, right.z - left.z) - 1.2) <= 1e-12);
  const at = OPEN.frame(0).translation;
  assert.ok(Math.abs(Math.hypot((right.x + left.x) / 2 - at.x, (right.z + left.z) / 2 - at.z)) <= 1e-12);
});
