import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieBuiltEnvironment, IAutoMovieVector3 } from "@automovie/interface";

import { buildingFrame } from "./buildingFrame";
import { emitBuildingStair } from "./emitBuildingStair";
import type { IBuildingPlansStair } from "./IBuildingPlansStair";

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

const STAIR: IBuildingPlansStair = {
  id: "main",
  rooms: ["ground/hall", "upper/landing"],
  endpoints: [
    { x: 1, y: 0, z: 1 },
    { x: 5, y: 3, z: 1 },
  ],
  width: 1,
  steps: 4,
  clearHeight: 2.6,
};

function near(actual: IAutoMovieVector3 | undefined, x: number, y: number, z: number): void {
  assert.ok(
    actual !== undefined && nclose(actual.x, x, 1e-12) && nclose(actual.y, y, 1e-12) && nclose(actual.z, z, 1e-12),
    `${JSON.stringify(actual)} != ${JSON.stringify({ x, y, z })}`,
  );
}

test("adds one stair element per tread in the lower room under the given parent", (): void => {
  const target: IAutoMovieBuiltEnvironment = environment();
  assert.ok(emitBuildingStair(target, "structure", buildingFrame({ x: 10, y: 0, z: 0 }), STAIR).success);
  assert.deepEqual(
    target.elements.map((element): [string, string, string | null, string | null] => [element.id, element.kind, element.parent, element.space]),
    [1, 2, 3, 4].map((step: number): [string, string, string | null, string | null] => [`stairs/main/step${step}`, "stair", "structure", "ground/hall"]),
  );
  assert.deepEqual(
    target.models.map((model): string => model.id),
    [1, 2, 3, 4].map((step: number): string => `house/stairs/main/step${step}`),
  );
});

test("places walkable tread support in the scene frame", (): void => {
  const target: IAutoMovieBuiltEnvironment = environment();
  assert.ok(emitBuildingStair(target, "structure", buildingFrame({ x: 10, y: 0, z: 0 }), STAIR).success);
  assert.equal(target.surfaces.length, 4);
  assert.ok(target.surfaces.every((record): boolean => record.space === "ground/hall"));
  // The flight runs along building +X; its first tread's left edge is on +Z.
  near(target.surfaces[0]?.surface.polygon[0], 11, 0.75, 1.5);
  near(target.surfaces[3]?.surface.polygon[2], 15, 3, 0.5);
  assert.deepEqual(
    target.walkable,
    target.surfaces.map((record): string => record.surface.id),
  );
});

test("connects the two rooms with an equal-step stair connector", (): void => {
  const target: IAutoMovieBuiltEnvironment = environment();
  assert.ok(emitBuildingStair(target, "structure", buildingFrame({ x: 10, y: 0, z: 0 }), STAIR).success);
  const [connector] = target.connectors;
  assert.equal(connector?.id, "stairs/main");
  assert.equal(connector?.kind, "stair");
  assert.equal(connector?.from, "ground/hall");
  assert.equal(connector?.to, "upper/landing");
  assert.equal(connector?.bidirectional, true);
  assert.equal(connector?.width, 1);
  assert.equal(connector?.clearHeight, 2.6);
  near(connector?.route[0], 11, 0, 1);
  near(connector?.route[1], 15, 3, 1);
  assert.deepEqual(connector?.steps, { count: 4, rise: 0.75, run: 1 });
  assert.deepEqual(connector?.elements, ["stairs/main/step1", "stairs/main/step2", "stairs/main/step3", "stairs/main/step4"]);
});
