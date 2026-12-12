import assert from "node:assert/strict";
import { expect, test } from "vitest";
import type { IAutoMovieModel } from "@automovie/interface";

import type { IFurnishingRectRect } from "./IFurnishingRectRect";
import { claimFurnishingRect } from "./claimFurnishingRect";
import { locateFurnishingRect } from "./locateFurnishingRect";
import { requireFurnishingRefusal } from "./requireFurnishingRefusal";

const MODEL: IAutoMovieModel = { id: "chair", name: null, origin: "generated", parts: [], skeleton: null, body: null, materials: [], asset: null };
const UNIT = { min: { x: -0.5, y: 0, z: -0.5 }, max: { x: 0.5, y: 1, z: 0.5 } };
const ROOM: IFurnishingRectRect = { minX: 0, maxX: 10, minZ: 0, maxZ: 6 };

test("blocks an accepted box under its label", (): void => {
  const blocked = new Map<string, IFurnishingRectRect>();
  assert.ok(claimFurnishingRect("chair", "chair-1", "chair", locateFurnishingRect(MODEL, UNIT, 2, 2, 0), ROOM, blocked).success);
  assert.deepEqual(blocked.get("chair-1"), { minX: 1.5, maxX: 2.5, minZ: 1.5, maxZ: 2.5 });
});

test("refuses a box past a wall with the origin range that keeps it inside", (): void => {
  expect(requireFurnishingRefusal(
    claimFurnishingRect("chair", "chair-1", "chair", locateFurnishingRect(MODEL, UNIT, 9.8, 2, 0), ROOM, new Map()),
  )).toMatchObject(
    {
      domain: "archetype",
      kind: "site",
      archetype: "chair",
      axis: "chair.x",
      value: { x: 9.8, z: 2 },
      feasible: { kind: "range", minimum: 0.5, maximum: 9.5, unit: "m" },
    },
  );
  expect(requireFurnishingRefusal(
    claimFurnishingRect("chair", "chair-1", "chair", locateFurnishingRect(MODEL, UNIT, 2, 5.8, 0), ROOM, new Map()),
  )).toMatchObject(
    { axis: "chair.z", feasible: { kind: "range", minimum: 0.5, maximum: 5.5, unit: "m" } },
  );
});

test("refuses a box wider than the room at its heading with no range", (): void => {
  const wide = { min: { x: -6, y: 0, z: -0.5 }, max: { x: 6, y: 1, z: 0.5 } };
  expect(requireFurnishingRefusal(claimFurnishingRect("bench", "bench-1", "bench", locateFurnishingRect(MODEL, wide, 5, 3, 0), ROOM, new Map()))).toMatchObject({
    axis: "bench.x",
    feasible: null,
  });
});

test("refuses an overlap, naming the blocked box and the nearest clear origin", (): void => {
  const blocked = new Map<string, IFurnishingRectRect>([["table", { minX: 4, maxX: 6, minZ: 2, maxZ: 4 }]]);
  expect(requireFurnishingRefusal(claimFurnishingRect("chair", "chair-1", "chair", locateFurnishingRect(MODEL, UNIT, 5, 3, 0), ROOM, blocked))).toMatchObject({
    kind: "site",
    axis: "chair",
    reason: "the box overlaps table",
    fix: "move its origin to x 3.5, z 3, the nearest clear origin at this heading",
  });
  assert.equal(blocked.size, 1);
});

test("says no clear origin exists when blocked boxes cover every origin", (): void => {
  const blocked = new Map<string, IFurnishingRectRect>([["floor", { ...ROOM }]]);
  expect(requireFurnishingRefusal(claimFurnishingRect("chair", "chair-1", "chair", locateFurnishingRect(MODEL, UNIT, 5, 3, 0), ROOM, blocked))).toMatchObject({
    axis: "chair",
    fix: "turn it, free a blocked area or enlarge the room, because no clear origin exists in the room at this heading",
  });
});
