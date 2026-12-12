import assert from "node:assert/strict";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { test } from "vitest";
import type { IAutoMovieEnvironmentContribution, IAutoMovieEnvironmentModule } from "@automovie/interface";

import type { IFurnishingRectRect } from "./IFurnishingRectRect";
import { ROOM_CLEARANCES } from "./ROOM_CLEARANCES";
import { createOfficeKit } from "./createOfficeKit";
import { requireFurnishingRefusal } from "./requireFurnishingRefusal";
import { measureFurnishRoom } from "./measureFurnishRoom";
import { overlapsFurnishingRect } from "./overlapsFurnishingRect";

const context = (seed: number | undefined): IAutoMovieEnvironmentModule.IContext => ({
  id: "office",
  seed,
  frame: {
    translation: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  },
  anchor: (id: string) => {
    throw new Error(`no anchor ${id}`);
  },
});

/** A role's room-frame XZ rectangle at a heading of -90, 0, 90 or 180 degrees about +Y. */
function rect(result: IAutoMovieEnvironmentContribution, role: string, heading: -90 | 0 | 90 | 180): IFurnishingRectRect {
  const model = result.models?.find((m) => m.id === `office/${role}`);
  const at = result.anchors?.[role]?.translation;
  assert.ok(model && at, role);
  const { min, max } = measureFurnishRoom(model);
  // A turn of +90 about +Y carries local (x, z) to (z, -x); -90 to (-z, x); 180 to (-x, -z).
  if (heading === 90) return { minX: at.x + min.z, maxX: at.x + max.z, minZ: at.z - max.x, maxZ: at.z - min.x };
  if (heading === -90) return { minX: at.x - max.z, maxX: at.x - min.z, minZ: at.z + min.x, maxZ: at.z + max.x };
  if (heading === 180) return { minX: at.x - max.x, maxX: at.x - min.x, minZ: at.z - max.z, maxZ: at.z - min.z };
  return { minX: at.x + min.x, maxX: at.x + max.x, minZ: at.z + min.z, maxZ: at.z + max.z };
}

const close = (a: number, b: number): void => assert.ok(Math.abs(a - b) <= 1e-9, `${a} is not ${b}`);
const ROOM = { width: 8, depth: 6 };
const { depth: APPROACH_DEPTH, width: APPROACH_WIDTH } = ROOM_CLEARANCES.clearFloor;
assert.ok(APPROACH_WIDTH !== null, "ADA 305.3 gives the clear floor a width");

test("stands the filing cabinet so its forward approach reaches the -x wall's run corner", (): void => {
  for (const seed of [undefined, 4]) {
    const filing = rect(requireArchetypeFixture(createOfficeKit({ room: ROOM, desks: 1 })(context(seed))), "filing", 90);
    close(filing.minX, -4);
    const centre: number = (filing.minZ + filing.maxZ) / 2;
    close(Math.max(filing.maxZ, centre + APPROACH_WIDTH / 2), 3);
  }
});

test("starts the bookcase at the +x wall's run corner, its back on the wall", (): void => {
  const bookcase = rect(requireArchetypeFixture(createOfficeKit({ room: ROOM, desks: 1 })(context(undefined))), "bookcase", -90);
  close(bookcase.maxX, 4);
  close(bookcase.minZ, -3);
});

test("turns each chair to its desk, front at the desk's edge, clear of the filing approach", (): void => {
  const result = requireArchetypeFixture(createOfficeKit({ room: ROOM, desks: 3 })(context(undefined)));
  const filing = rect(result, "filing", 90);
  const centre: number = (filing.minZ + filing.maxZ) / 2;
  const approach: IFurnishingRectRect = {
    minX: filing.maxX,
    maxX: filing.maxX + APPROACH_DEPTH,
    minZ: centre - APPROACH_WIDTH / 2,
    maxZ: centre + APPROACH_WIDTH / 2,
  };
  for (let i = 1; i <= 3; ++i) {
    const desk = rect(result, `desk-${i}`, 0);
    const chair = rect(result, `desk-${i}/chair`, 180);
    close(chair.minZ, desk.maxZ);
    assert.equal(overlapsFurnishingRect(desk, approach), false, `desk-${i}`);
    assert.equal(overlapsFurnishingRect(chair, approach), false, `desk-${i}/chair`);
  }
});

test("refuses more desks than the room holds", (): void => {
  const finding = requireFurnishingRefusal(createOfficeKit({ room: ROOM, desks: 40 })(context(undefined)));
  assert.equal(finding.axis, "desks");
  assert.equal(finding.value, 40);
});
