import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModel, IAutoMoviePropBox } from "@automovie/interface";

import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import type { IFurnishRoomGrid } from "./IFurnishRoomGrid";
import type { IFurnishRoomGroupPart } from "./IFurnishRoomGroupPart";
import type { IFurnishingRectPlacement } from "./IFurnishingRectPlacement";
import type { IFurnishingRectRect } from "./IFurnishingRectRect";
import { locateFurnishingRect } from "./locateFurnishingRect";
import { placeFurnishRoomGrid } from "./placeFurnishRoomGrid";
import { requireFurnishingRefusal } from "./requireFurnishingRefusal";

const STOOL: IAutoMovieModel = {
  id: "stool",
  name: null,
  origin: "generated",
  parts: [],
  skeleton: null,
  body: null,
  materials: [],
  asset: null,
};
const UNIT: IAutoMoviePropBox = { min: { x: -0.5, y: 0, z: -0.5 }, max: { x: 0.5, y: 1, z: 0.5 } };
// A 10 m by 6 m room with 1 m aisles: unit groups at a 2 m pitch fit 4 columns
// and 2 rows, the first slot's group centred 1.5 m in from the -X -Z corner.
const ROOM: IFurnishingRectRect = { minX: -5, maxX: 5, minZ: -3, maxZ: 3 };
const PROTOTYPE: IFurnishRoomGroupPart[] = [{ role: "", placement: locateFurnishingRect(STOOL, UNIT, 0, 0, 0) }];

describe("placeFurnishRoomGrid", (): void => {
  test("fills slots along +X from the corner, an aisle in and a group and an aisle apart", (): void => {
    const placed = requireArchetypeFixture(placeFurnishRoomGrid("room", grid(5), PROTOTYPE, ROOM, 1, new Map(), new Map()));
    assert.deepEqual(
      [...placed.entries()].map(([role, at]): [string, number, number] => [role, at.x, at.z]),
      [
        ["seat-1", -3.5, -1.5],
        ["seat-2", -1.5, -1.5],
        ["seat-3", 0.5, -1.5],
        ["seat-4", 2.5, -1.5],
        ["seat-5", -3.5, 0.5],
      ],
    );
    assert.deepEqual(placed.get("seat-5")?.rect, { minX: -4, maxX: -3, minZ: 0, maxZ: 1 });
  });

  test("skips a slot a blocked rectangle enters and a group already placed", (): void => {
    const overrides: Map<string, IFurnishingRectPlacement> = new Map([["seat-1", locateFurnishingRect(STOOL, UNIT, 4, 2, 0)]]);
    const blocked: Map<string, IFurnishingRectRect> = new Map([["pillar", { minX: -4, maxX: -3, minZ: -2, maxZ: -1 }]]);
    const placed = requireArchetypeFixture(placeFurnishRoomGrid("room", grid(2), PROTOTYPE, ROOM, 1, blocked, overrides));
    assert.equal(placed.get("seat-1")?.x, 4);
    assert.deepEqual([placed.get("seat-2")?.x, placed.get("seat-2")?.z], [-1.5, -1.5]);
  });

  test("refuses a count past the slots, offering the groups placed before it", (): void => {
    const refused = requireFurnishingRefusal(placeFurnishRoomGrid("room", grid(9), PROTOTYPE, ROOM, 1, new Map(), new Map()));
    assert.equal(refused.axis, "stools");
    assert.equal(refused.value, 9);
    assert.deepEqual(refused.feasible, { kind: "range", minimum: 1, maximum: 8, unit: "" });
  });
});

function grid(count: number): IFurnishRoomGrid {
  return { count, capacity: "stools", prefix: "seat", group: [] };
}
