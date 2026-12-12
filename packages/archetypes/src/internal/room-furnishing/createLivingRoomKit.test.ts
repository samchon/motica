import assert from "node:assert/strict";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { test } from "vitest";
import type { IAutoMovieEnvironmentContribution, IAutoMovieEnvironmentModule } from "@automovie/interface";

import type { IFurnishingRectRect } from "./IFurnishingRectRect";
import { createLivingRoomKit } from "./createLivingRoomKit";
import { requireFurnishingRefusal } from "./requireFurnishingRefusal";
import { measureFurnishRoom } from "./measureFurnishRoom";

const context = (seed: number | undefined): IAutoMovieEnvironmentModule.IContext => ({
  id: "lounge",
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

/** A role's room-frame XZ rectangle at a heading of 0, 90 or 180 degrees about +Y. */
function rect(result: IAutoMovieEnvironmentContribution, role: string, heading: 0 | 90 | 180): IFurnishingRectRect {
  const model = result.models?.find((m) => m.id === `lounge/${role}`);
  const at = result.anchors?.[role]?.translation;
  assert.ok(model && at, role);
  const { min, max } = measureFurnishRoom(model);
  // A turn of +90 about +Y carries local (x, z) to (z, -x); 180 to (-x, -z).
  if (heading === 90) return { minX: at.x + min.z, maxX: at.x + max.z, minZ: at.z - max.x, maxZ: at.z - min.x };
  if (heading === 180) return { minX: at.x - max.x, maxX: at.x - min.x, minZ: at.z - max.z, maxZ: at.z - min.z };
  return { minX: at.x + min.x, maxX: at.x + max.x, minZ: at.z + min.z, maxZ: at.z + max.z };
}

const close = (a: number, b: number): void => assert.ok(Math.abs(a - b) <= 1e-9, `${a} is not ${b}`);

test("spaces the coffee table and both armchairs `tableGap` apart, centred on the sofa", (): void => {
  for (const [seed, tableGap] of [[undefined, 0.45], [9, 0.6]] satisfies [number | undefined, number][]) {
    const result = requireArchetypeFixture(createLivingRoomKit({ room: { width: 6, depth: 6 }, tableGap }, 0.4)(context(seed)));
    const sofa = rect(result, "sofa", 0);
    const coffee = rect(result, "coffee", 180);
    const left = rect(result, "armchair-left", 180);
    const right = rect(result, "armchair-right", 180);
    close(sofa.minX + sofa.maxX, 0);
    close(sofa.minZ, -3);
    close(coffee.minZ - sofa.maxZ, tableGap);
    close(coffee.minX + coffee.maxX, 0);
    close(left.minZ - coffee.maxZ, tableGap);
    close(right.minZ - coffee.maxZ, tableGap);
    close(right.minX - left.maxX, tableGap);
    close(left.minX + right.maxX, 0);
  }
});

test("centres the bookcase along the -x wall, its back on the wall", (): void => {
  const result = requireArchetypeFixture(createLivingRoomKit({ room: { width: 6, depth: 6 } }, 0.4)(context(undefined)));
  const bookcase = rect(result, "bookcase", 90);
  close(bookcase.minX, -3);
  close(bookcase.minZ + bookcase.maxZ, 0);
});

test("takes the default gap when none is given and refuses a negative one", (): void => {
  const result = requireArchetypeFixture(createLivingRoomKit({ room: { width: 6, depth: 6 } }, 0.4)(context(undefined)));
  close(rect(result, "coffee", 180).minZ - rect(result, "sofa", 0).maxZ, 0.4);
  assert.match(
    requireFurnishingRefusal(createLivingRoomKit({ room: { width: 6, depth: 6 }, tableGap: -0.2 }, 0.4)(context(undefined))).reason,
    /^lounge tableGap needs a nonnegative distance: -0\.2$/,
  );
});
