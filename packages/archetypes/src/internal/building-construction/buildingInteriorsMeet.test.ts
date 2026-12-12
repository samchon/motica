import assert from "node:assert/strict";
import { test } from "vitest";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { buildingInteriorsMeet } from "./buildingInteriorsMeet";
import { draftBuildingRegion } from "./draftBuildingRegion";
import type { IBuildingPlansRegion } from "./IBuildingPlansRegion";

function room(x: number, z: number, width: number, depth: number): IBuildingPlansRegion {
  return requireArchetypeFixture(draftBuildingRegion({ type: "rectangle", value: { x, z, width, depth } }, "room"));
}

test("detects rooms whose interiors share area", (): void => {
  assert.equal(buildingInteriorsMeet(room(0, 0, 4, 3), room(3, 1, 4, 3)), true);
  assert.equal(buildingInteriorsMeet(room(0, 0, 4, 4), room(1, 1, 1, 1)), true);
});

test("treats rooms sharing only a wall line or a corner as apart", (): void => {
  assert.equal(buildingInteriorsMeet(room(0, 0, 4, 3), room(4, 0, 2, 3)), false);
  assert.equal(buildingInteriorsMeet(room(0, 0, 4, 3), room(4, 3, 2, 2)), false);
});

test("treats rooms with disjoint bounds as apart, in either order", (): void => {
  assert.equal(buildingInteriorsMeet(room(0, 0, 1, 1), room(5, 5, 1, 1)), false);
  assert.equal(buildingInteriorsMeet(room(5, 5, 1, 1), room(0, 0, 1, 1)), false);
});

test("separates an L-shaped room from a room filling its notch", (): void => {
  const l: IBuildingPlansRegion = requireArchetypeFixture(draftBuildingRegion(
    {
      type: "polygon",
      value: {
        vertices: [
          { x: 0, z: 0 },
          { x: 4, z: 0 },
          { x: 4, z: 2 },
          { x: 2, z: 2 },
          { x: 2, z: 4 },
          { x: 0, z: 4 },
        ],
      },
    },
    "l",
  ));
  assert.equal(buildingInteriorsMeet(l, room(2, 2, 2, 2)), false);
  assert.equal(buildingInteriorsMeet(l, room(1.5, 1.5, 2, 2)), true);
});
