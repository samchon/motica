import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieBuiltEnvironment, IAutoMovieTransform } from "@automovie/interface";

import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { BUILDING_FLOOR_COLOR } from "./BUILDING_FLOOR_COLOR";
import { buildingFrame } from "./buildingFrame";
import { buildingModel } from "./buildingModel";
import { draftBuildingRegion } from "./draftBuildingRegion";
import { emitBuildingRoom } from "./emitBuildingRoom";
import type { IBuildingPlansLevel } from "./IBuildingPlansLevel";
import type { IBuildingPlansRoom } from "./IBuildingPlansRoom";

function environment(): IAutoMovieBuiltEnvironment {
  return {
    id: "house",
    version: 1,
    units: "meter",
    buildings: [],
    models: [],
    modelReferences: [],
    elements: [],
    spaces: [],
    surfaces: [],
    walkable: [],
    boundaries: [],
    openings: [],
    connectors: [],
  };
}

const LEVEL: IBuildingPlansLevel = { id: "upper", elevation: 3, height: 2.6, rooms: [], openings: [] };

function room(): IBuildingPlansRoom {
  const region = requireArchetypeFixture(draftBuildingRegion({ type: "rectangle", value: { x: 0, z: 0, width: 4, depth: 3 } }, "hall"));
  return { id: "hall", region, support: region };
}

test("anchors the room at its support anchor on the storey floor, in the building's frame", (): void => {
  const target: IAutoMovieBuiltEnvironment = environment();
  const anchors: Record<string, IAutoMovieTransform> = {};
  assert.ok(emitBuildingRoom(target, anchors, "structure", LEVEL, room(), 0.2, "#ffffff", buildingFrame({ x: 10, y: 1, z: 0 })).success);
  assert.deepEqual(anchors["upper/hall"]?.translation, { x: 12, y: 4, z: 1.5 });
  const [space] = target.spaces;
  assert.equal(space?.id, "upper/hall");
  assert.equal(space?.kind, "room");
  assert.equal(space?.parent, "structure");
  assert.equal(space?.cells?.length, 2);
});

test("records a walkable floor at the storey height, shifted with the building", (): void => {
  const target: IAutoMovieBuiltEnvironment = environment();
  assert.ok(emitBuildingRoom(target, {}, "structure", LEVEL, room(), 0.2, "#ffffff", buildingFrame({ x: 10, y: 1, z: 0 })).success);
  const [record] = target.surfaces;
  assert.equal(record?.space, "upper/hall");
  assert.equal(record?.surface.id, "house/upper/hall/floor");
  assert.deepEqual(record?.surface.height, { kind: "constant", value: 4 });
  assert.equal(record?.surface.holes, undefined);
  const xs: number[] = record?.surface.polygon.map((p): number => p.x) ?? [];
  assert.deepEqual([Math.min(...xs), Math.max(...xs)], [10, 14]);
  assert.ok(record?.surface.polygon.every((p): boolean => p.y === 4));
  assert.deepEqual(target.walkable, ["house/upper/hall/floor"]);
});

test("centres the floor and ceiling slabs half a slab beyond the storey", (): void => {
  const target: IAutoMovieBuiltEnvironment = environment();
  assert.ok(emitBuildingRoom(target, {}, "structure", LEVEL, room(), 0.2, "#ffffff", buildingFrame({ x: 0, y: 0, z: 0 })).success);
  assert.deepEqual(
    target.elements.map((element): [string, string, string | null, number] => [element.id, element.kind, element.model, element.transform.translation.y]),
    [
      ["upper/hall/floor", "floor", "house/upper/hall/floor", 3 - 0.1],
      ["upper/hall/ceiling", "ceiling", "house/upper/hall/ceiling", 3 + 2.6 + 0.1],
    ],
  );
  const floorSwatch = buildingModel("probe", "probe", { type: "primitive", shape: { type: "box", width: 1, height: 1, depth: 1 } }, BUILDING_FLOOR_COLOR).materials[0]?.baseColor;
  assert.deepEqual(target.models[0]?.materials[0]?.baseColor, floorSwatch);
});

test("carries a floor hole into the walkable surface", (): void => {
  const holed: IBuildingPlansRoom = room();
  const floor = requireArchetypeFixture(draftBuildingRegion(
    {
      type: "polygon",
      value: {
        vertices: [
          { x: 0, z: 0 },
          { x: 4, z: 0 },
          { x: 4, z: 3 },
          { x: 0, z: 3 },
        ],
        holes: [
          [
            { x: 1, z: 1 },
            { x: 2, z: 1 },
            { x: 2, z: 2 },
            { x: 1, z: 2 },
          ],
        ],
      },
    },
    "floor",
  ));
  holed.floor = floor;
  holed.support = floor;
  const target: IAutoMovieBuiltEnvironment = environment();
  assert.ok(emitBuildingRoom(target, {}, "structure", LEVEL, holed, 0.2, "#ffffff", buildingFrame({ x: 0, y: 0, z: 0 })).success);
  assert.equal(target.surfaces[0]?.surface.holes?.length, 1);
});
