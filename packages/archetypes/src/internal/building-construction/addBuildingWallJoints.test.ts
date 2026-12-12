import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineFraming } from "@automovie/engine";

import { addBuildingWallJoints } from "./addBuildingWallJoints";
import type { IBuildingAssembly } from "./IBuildingAssembly";
import type { IBuildingPlansLevel } from "./IBuildingPlansLevel";

const LEVEL: IBuildingPlansLevel = { id: "upper", elevation: 3, height: 2.5, rooms: [], openings: [] };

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

test("adds one storey-high joint element per hull, centred at mid-storey", (): void => {
  const target: IBuildingAssembly = assembly();
  const result = addBuildingWallJoints(
    target,
    LEVEL,
    {
      trims: [],
      hulls: [
        {
          key: "4,0",
          hull: [
            { x: 3.9, y: 0, z: -0.1 },
            { x: 4.1, y: 0, z: -0.1 },
            { x: 4.1, y: 0, z: 0.1 },
            { x: 3.9, y: 0, z: 0.1 },
          ],
        },
      ],
    },
    "#ffffff",
  );
  assert.ok(result.success);
  assert.deepEqual(
    target.environment.elements.map((element): [string, string, string | null, string | null] => [
      element.id,
      element.kind,
      element.space,
      element.model,
    ]),
    [["upper/joint/4,0", "wall joint", null, "house/upper/joint/4,0"]],
  );
  assert.deepEqual(target.environment.elements[0]?.transform.translation, { x: 0, y: 3 + 2.5 / 2, z: 0 });
  const model = target.environment.models[0];
  assert.ok(model);
  const extent = AutoMovieEngineFraming.computeModelRestExtent(model);
  assert.ok(extent);
  const sizes: number[] = [extent.max.x - extent.min.x, extent.max.y - extent.min.y, extent.max.z - extent.min.z].sort(
    (a: number, b: number): number => a - b,
  );
  assert.ok(nclose(sizes[0] ?? NaN, 0.2, 1e-12) && nclose(sizes[1] ?? NaN, 0.2, 1e-12) && nclose(sizes[2] ?? NaN, 2.5, 1e-12), JSON.stringify(sizes));
});

test("adds nothing without hulls", (): void => {
  const target: IBuildingAssembly = assembly();
  assert.ok(addBuildingWallJoints(target, LEVEL, { trims: [], hulls: [] }, "#ffffff").success);
  assert.deepEqual(target.environment.elements, []);
  assert.deepEqual(target.environment.models, []);
});
