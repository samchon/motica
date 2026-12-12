import assert from "node:assert/strict";
import { test } from "vitest";
import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertBuildingRefusal } from "./assertBuildingRefusal";
import { buildingWalls } from "./buildingWalls";
import { draftBuildingRegion } from "./draftBuildingRegion";
import type { IBuildingPlansLevel } from "./IBuildingPlansLevel";
import type { IBuildingPlansRoom } from "./IBuildingPlansRoom";
import type { IBuildingWallsWall } from "./IBuildingWallsWall";

function room(id: string, x: number, z: number, width: number, depth: number): IBuildingPlansRoom {
  const region = requireArchetypeFixture(draftBuildingRegion({ type: "rectangle", value: { x, z, width, depth } }, id));
  return { id, region, support: region };
}

function level(rooms: IBuildingPlansRoom[], openings: AutoMovieArchetypeEnvironment.IBuildingOpening[] = []): IBuildingPlansLevel {
  return { id: "ground", elevation: 0, height: 2.8, rooms, openings };
}

function sides(walls: readonly IBuildingWallsWall[]): Record<string, [string | null, string | null]> {
  return Object.fromEntries(walls.map((wall): [string, [string | null, string | null]] => [wall.key, [wall.left, wall.right]]));
}

function passage(id: string, from: string, to: string | null): AutoMovieArchetypeEnvironment.IBuildingPassageOpening {
  return { id, kind: "passage", between: { from, to }, width: 0.9, height: 2 };
}

test("shares one partition between neighbouring rooms, ordered by X then Z", (): void => {
  const walls = requireArchetypeFixture(buildingWalls(level([room("hall", 0, 0, 6, 4), room("study", 6, 0, 3, 4)])));
  assert.equal(walls.length, 7);
  assert.deepEqual(sides(walls)["6,0:6,4"], ["hall", "study"]);
  for (const wall of walls) assert.ok(wall.from.x < wall.to.x || (wall.from.x === wall.to.x && wall.from.y < wall.to.y), wall.key);
  assert.equal(walls.filter((wall): boolean => wall.right === null || wall.left === null).length, 6);
});

test("splits a wall at a neighbour's corner on it", (): void => {
  const walls = sides(requireArchetypeFixture(buildingWalls(level([room("hall", 0, 0, 6, 4), room("closet", 6, 0, 2, 2)]))));
  assert.deepEqual(walls["6,0:6,2"], ["hall", "closet"]);
  assert.deepEqual(walls["6,2:6,4"], ["hall", null]);
  assert.equal(walls["6,0:6,4"], undefined);
});

test("binds an opening to its one wall, turned when it opens from the wall's left room", (): void => {
  const rooms: IBuildingPlansRoom[] = [room("hall", 0, 0, 6, 4), room("study", 6, 0, 3, 4)];
  const walls = requireArchetypeFixture(buildingWalls(level(rooms, [passage("door", "hall", "study"), passage("back", "study", "hall")])));
  const partition: IBuildingWallsWall | undefined = walls.find((wall): boolean => wall.key === "6,0:6,4");
  assert.deepEqual(
    partition?.openings.map((binding): [string, boolean] => [binding.opening.id, binding.turn]),
    [
      ["door", true],
      ["back", false],
    ],
  );
});

test("selects an outdoor wall by its exact edge, in either direction", (): void => {
  const rooms: IBuildingPlansRoom[] = [room("hall", 0, 0, 6, 4)];
  const front: AutoMovieArchetypeEnvironment.IBuildingPassageOpening = {
    ...passage("front", "hall", null),
    edge: { from: { x: 6, z: 0 }, to: { x: 0, z: 0 } },
  };
  const walls = requireArchetypeFixture(buildingWalls(level(rooms, [front])));
  assert.deepEqual(
    walls.filter((wall): boolean => wall.openings.length > 0).map((wall): string => wall.key),
    ["0,0:6,0"],
  );
});

test("refuses an opening that names no wall or several", (): void => {
  const rooms: IBuildingPlansRoom[] = [room("hall", 0, 0, 6, 4), room("study", 7, 0, 3, 4)];
  assertBuildingRefusal(buildingWalls(level(rooms, [passage("door", "hall", "study")])), /^level "ground" opening "door" must name one wall segment; found 0$/);
  assertBuildingRefusal(buildingWalls(level(rooms, [passage("front", "hall", null)])), /opening "front" must name one wall segment; found 4/);
});

test("refuses two rooms on the same side of a wall", (): void => {
  assertBuildingRefusal(
    buildingWalls(level([room("hall", 0, 0, 6, 4), room("copy", 0, 0, 6, 4)])),
    /^level "ground" rooms "hall" and "copy" occupy the same side of wall/,
  );
});
