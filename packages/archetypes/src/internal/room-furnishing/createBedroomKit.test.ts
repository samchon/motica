import assert from "node:assert/strict";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { test } from "vitest";
import type { IAutoMovieEnvironmentContribution, IAutoMovieEnvironmentModule, IAutoMovieModel } from "@automovie/interface";

import { createBedroomKit } from "./createBedroomKit";
import { requireFurnishingRefusal } from "./requireFurnishingRefusal";
import { measureFurnishRoom } from "./measureFurnishRoom";

const context = (seed: number | undefined): IAutoMovieEnvironmentModule.IContext => ({
  id: "bedroom",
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

/** A role's room-frame X and Z span; `turned` reads a piece standing at heading 180. */
function span(result: IAutoMovieEnvironmentContribution, role: string, turned: boolean) {
  const model: IAutoMovieModel | undefined = result.models?.find((m) => m.id === `bedroom/${role}`);
  assert.ok(model, role);
  const { min, max } = measureFurnishRoom(model);
  const at = result.anchors?.[role]?.translation;
  assert.ok(at, role);
  return turned
    ? { minX: at.x - max.x, maxX: at.x - min.x, minZ: at.z - max.z, maxZ: at.z - min.z }
    : { minX: at.x + min.x, maxX: at.x + max.x, minZ: at.z + min.z, maxZ: at.z + max.z };
}

const close = (a: number, b: number): void => assert.ok(Math.abs(a - b) <= 1e-12, `${a} is not ${b}`);

test("centres the bed's head on the -z wall and runs the wardrobe then the chest along the +z wall", (): void => {
  for (const seed of [undefined, 3]) {
    const result = requireArchetypeFixture(createBedroomKit({ room: { width: 4.5, depth: 5 } }, 0.25)(context(seed)));
    const bed = span(result, "bed", false);
    close(bed.minX + bed.maxX, 0);
    close(bed.minZ, -2.5);
    const wardrobe = span(result, "wardrobe", true);
    const chest = span(result, "chest", true);
    // The +z run starts at the +x corner and runs toward -x.
    close(wardrobe.maxX, 2.25);
    close(wardrobe.maxZ, 2.5);
    close(wardrobe.minX - chest.maxX, 0.25);
    close(chest.maxZ, 2.5);
  }
});

test("takes a given chest gap over the default", (): void => {
  const result = requireArchetypeFixture(createBedroomKit({ room: { width: 4.5, depth: 5 }, chestGap: 0.6 }, 0.25)(context(undefined)));
  close(span(result, "wardrobe", true).minX - span(result, "chest", true).maxX, 0.6);
});

test("refuses a negative chest gap and a room too narrow for the bed's side clearances", (): void => {
  assert.match(
    requireFurnishingRefusal(createBedroomKit({ room: { width: 4.5, depth: 5 }, chestGap: -0.1 }, 0.25)(context(undefined))).reason,
    /^bedroom chestGap needs a nonnegative distance: -0\.1$/,
  );
  // A double bed is about 1.4 m wide; two 0.76 m side clearances do not fit in 2.5 m.
  assert.match(
    requireFurnishingRefusal(createBedroomKit({ room: { width: 2.5, depth: 5 } }, 0.25)(context(undefined))).reason,
    /bedroom bed left side clearance is outside the usable room/,
  );
});
