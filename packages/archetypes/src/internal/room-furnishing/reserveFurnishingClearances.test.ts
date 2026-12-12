import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieFurnishingClearance, IAutoMovieModel, IAutoMoviePropBox } from "@automovie/interface";

import type { IFurnishingRectPlacement } from "./IFurnishingRectPlacement";
import type { IFurnishingRectRect } from "./IFurnishingRectRect";
import type { IResolveFurnishingPiecesPiece } from "./IResolveFurnishingPiecesPiece";
import { locateFurnishingRect } from "./locateFurnishingRect";
import { requireFurnishingRefusal } from "./requireFurnishingRefusal";
import { reserveFurnishingClearances } from "./reserveFurnishingClearances";

const DESK: IAutoMovieModel = {
  id: "desk",
  name: null,
  origin: "generated",
  parts: [],
  skeleton: null,
  body: null,
  materials: [],
  asset: null,
};
// A 1 m by 0.5 m desk at the room's centre, front to +Z.
const BOUNDS: IAutoMoviePropBox = { min: { x: -0.5, y: 0, z: -0.25 }, max: { x: 0.5, y: 0.75, z: 0.25 } };
const AT: IFurnishingRectPlacement = locateFurnishingRect(DESK, BOUNDS, 0, 0, 0);
const ROOM: IFurnishingRectRect = { minX: -3, maxX: 3, minZ: -2, maxZ: 2 };

describe("reserveFurnishingClearances", (): void => {
  test("reaches the front clearance its depth out of the front face, the face or the aisle wide", (): void => {
    const blocked: Map<string, IFurnishingRectRect> = new Map();
    const clearances: Set<string> = new Set();
    assert.ok(reserveFurnishingClearances("office", "desk", piece([{ depth: 0.6 }]), AT, 1.2, ROOM, blocked, clearances).success);
    // The 1.2 m aisle is wider than the 1 m face.
    assert.deepEqual(blocked.get("desk/clear/front"), { minX: -0.6, maxX: 0.6, minZ: 0.25, maxZ: 0.85 });
    assert.deepEqual([...clearances], ["desk/clear/front"]);
  });

  test("reaches a side clearance off the left or right face, centred along it", (): void => {
    const blocked: Map<string, IFurnishingRectRect> = new Map();
    assert.ok(reserveFurnishingClearances("office", "desk", piece([{ side: "left", depth: 0.4, width: 0.3 }, { side: "right", name: "drawer", depth: 0.5 }]), AT, 0, ROOM, blocked, new Set()).success);
    assert.deepEqual(blocked.get("desk/clear/left"), { minX: -0.9, maxX: -0.5, minZ: -0.15, maxZ: 0.15 });
    assert.deepEqual(blocked.get("desk/clear/drawer"), { minX: 0.5, maxX: 1, minZ: -0.25, maxZ: 0.25 });
  });

  test("lets clearances share floor but refuses one a box enters", (): void => {
    const clearances: Set<string> = new Set(["chair/clear/front"]);
    const shared: Map<string, IFurnishingRectRect> = new Map([["chair/clear/front", { minX: -1, maxX: 1, minZ: 0.3, maxZ: 0.6 }]]);
    assert.ok(reserveFurnishingClearances("office", "desk", piece([{ depth: 0.6 }]), AT, 0, ROOM, shared, clearances).success);
    const boxed: Map<string, IFurnishingRectRect> = new Map([["cabinet", { minX: -1, maxX: 1, minZ: 0.3, maxZ: 0.6 }]]);
    assert.match(
      requireFurnishingRefusal(reserveFurnishingClearances("office", "desk", piece([{ depth: 0.6 }]), AT, 0, ROOM, boxed, new Set())).reason,
      /^office cabinet blocks desk front clearance$/,
    );
  });

  test("refuses a repeated name, an empty clearance and one leaving the room", (): void => {
    const run = (clear: IAutoMovieFurnishingClearance[]): string =>
      requireFurnishingRefusal(reserveFurnishingClearances("office", "desk", piece(clear), AT, 0, ROOM, new Map(), new Set())).reason;
    assert.match(run([{ depth: 0.4 }, { depth: 0.6 }]), /names clearance "front" twice/);
    assert.match(run([{ depth: 0 }]), /needs a positive depth and width/);
    assert.match(run([{ depth: 2 }]), /clearance is outside the usable room/);
  });
});

function piece(clear: IAutoMovieFurnishingClearance[]): IResolveFurnishingPiecesPiece {
  return { model: DESK, bounds: BOUNDS, place: { kind: "at", at: { x: 0, z: 0 } }, clear };
}
