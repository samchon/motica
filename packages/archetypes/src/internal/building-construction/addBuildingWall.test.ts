import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineFraming, AutoMovieEngineTransform } from "@automovie/engine";
import type { IAutoMovieEnvironmentModule, IAutoMovieVector3 } from "@automovie/interface";

import { addBuildingWall } from "./addBuildingWall";
import type { IBuildingAssembly } from "./IBuildingAssembly";
import type { IBuildingPlansLevel } from "./IBuildingPlansLevel";
import type { IBuildingWallsWall } from "./IBuildingWallsWall";

const LEVEL: IBuildingPlansLevel = { id: "ground", elevation: 0, height: 2.8, rooms: [], openings: [] };
const CONTEXT: IAutoMovieEnvironmentModule.IContext = {
  id: "house",
  seed: undefined,
  frame: AutoMovieEngineTransform.identity(),
  anchor: (name: string) => {
    throw new Error(`no anchor ${name}`);
  },
};

function assembly(): IBuildingAssembly {
  return {
    environment: {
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
    },
    anchors: {},
    props: [],
    clips: [],
  };
}

function wall(from: { x: number; y: number }, to: { x: number; y: number }, right: string | null): IBuildingWallsWall {
  return { key: `${from.x},${from.y}:${to.x},${to.y}`, from, to, left: "hall", right, openings: [] };
}

function near(actual: IAutoMovieVector3 | undefined, x: number, y: number, z: number): void {
  assert.ok(
    actual !== undefined && nclose(actual.x, x, 1e-12) && nclose(actual.y, y, 1e-12) && nclose(actual.z, z, 1e-12),
    `${JSON.stringify(actual)} != ${JSON.stringify({ x, y, z })}`,
  );
}

test("records an exterior boundary face along the wall at full storey height", (): void => {
  const target: IBuildingAssembly = assembly();
  assert.ok(addBuildingWall(target, LEVEL, wall({ x: 0, y: 0 }, { x: 6, y: 0 }, null), 0.2, "#ffffff", CONTEXT, { from: 0, to: 0 }).success);
  const [boundary] = target.environment.boundaries;
  assert.equal(boundary?.id, "ground/wall/0,0:6,0");
  assert.equal(boundary?.kind, "exterior");
  assert.deepEqual(boundary?.spaces, ["ground/hall"]);
  assert.deepEqual(boundary?.elements, ["ground/wall/0,0:6,0"]);
  assert.equal(boundary?.face?.thickness, 0.2);
  assert.deepEqual(boundary?.face?.outline, [
    { x: 0, y: 0 },
    { x: 6, y: 0 },
    { x: 6, y: 2.8 },
    { x: 0, y: 2.8 },
  ]);
});

test("records a partition between two rooms", (): void => {
  const target: IBuildingAssembly = assembly();
  assert.ok(addBuildingWall(target, LEVEL, wall({ x: 6, y: 0 }, { x: 6, y: 4 }, "study"), 0.2, "#ffffff", CONTEXT, { from: 0, to: 0 }).success);
  assert.equal(target.environment.boundaries[0]?.kind, "partition");
  assert.deepEqual(target.environment.boundaries[0]?.spaces, ["ground/hall", "ground/study"]);
});

test("centres the trimmed solid between its joint trims", (): void => {
  const target: IBuildingAssembly = assembly();
  assert.ok(addBuildingWall(target, LEVEL, wall({ x: 0, y: 0 }, { x: 6, y: 0 }, null), 0.2, "#ffffff", CONTEXT, { from: 0.1, to: 0.3 }).success);
  const [element] = target.environment.elements;
  assert.equal(element?.id, "ground/wall/0,0:6,0");
  assert.equal(element?.kind, "wall");
  assert.equal(element?.space, "ground/hall");
  near(element?.transform.translation, 0.1 + (6 - 0.4) / 2, 1.4, 0);
  const model = target.environment.models[0];
  assert.ok(model);
  const extent = AutoMovieEngineFraming.computeModelRestExtent(model);
  assert.ok(extent);
  assert.ok(nclose(extent.max.x - extent.min.x, 5.6, 1e-9), JSON.stringify(extent));
  assert.ok(nclose(extent.max.y - extent.min.y, 2.8, 1e-9), JSON.stringify(extent));
  assert.ok(nclose(extent.max.z - extent.min.z, 0.2, 1e-9), JSON.stringify(extent));
});

test("turns the wall frame so its local +X runs from the first point to the second", (): void => {
  const target: IBuildingAssembly = assembly();
  assert.ok(addBuildingWall(target, LEVEL, wall({ x: 0, y: 0 }, { x: 0, y: 4 }, null), 0.2, "#ffffff", CONTEXT, { from: 0, to: 0 }).success);
  near(target.environment.elements[0]?.transform.translation, 0, 1.4, 2);
});

test("cuts each bound opening into the wall", (): void => {
  const target: IBuildingAssembly = assembly();
  const bound: IBuildingWallsWall = wall({ x: 0, y: 0 }, { x: 6, y: 0 }, "study");
  bound.openings.push({
    opening: { id: "door", kind: "passage", between: { from: "hall", to: "study" }, width: 0.9, height: 2 },
    turn: true,
  });
  assert.ok(addBuildingWall(target, LEVEL, bound, 0.2, "#ffffff", CONTEXT, { from: 0, to: 0 }).success);
  assert.deepEqual(
    target.environment.openings.map((opening): [string, string] => [opening.id, opening.boundary]),
    [["ground/door", "ground/wall/0,0:6,0"]],
  );
});
