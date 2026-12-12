import assert from "node:assert/strict";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { test } from "vitest";
import type { IAutoMovieEnvironmentContribution, IAutoMovieEnvironmentModule, IAutoMovieModel, IAutoMoviePropBox } from "@automovie/interface";

import { createKitchenKit } from "./createKitchenKit";
import { requireFurnishingRefusal } from "./requireFurnishingRefusal";
import { measureFurnishRoom } from "./measureFurnishRoom";

const context = (seed: number | undefined): IAutoMovieEnvironmentModule.IContext => ({
  id: "kitchen",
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
const RUN: readonly string[] = ["refrigerator", "counter-1", "range", "counter-2"];

/** Each run role's measured box and its room-frame X and Z span. */
function spans(result: IAutoMovieEnvironmentContribution) {
  return RUN.map((role) => {
    const model: IAutoMovieModel | undefined = result.models?.find((m) => m.id === `kitchen/${role}`);
    assert.ok(model, role);
    const box: IAutoMoviePropBox = measureFurnishRoom(model);
    const at = result.anchors?.[role]?.translation;
    assert.ok(at, role);
    return { box, minX: at.x + box.min.x, maxX: at.x + box.max.x, minZ: at.z + box.min.z };
  });
}

const close = (a: number, b: number): void => assert.ok(Math.abs(a - b) <= 1e-12, `${a} is not ${b}`);

test("runs the refrigerator from the -z wall's corner, each piece abutting the one before", (): void => {
  for (const seed of [undefined, 11]) {
    const run = spans(requireArchetypeFixture(createKitchenKit({ room: { width: 6, depth: 4 } })(context(seed))));
    close(run[0]?.minX ?? NaN, -3);
    for (const piece of run) close(piece.minZ, -2);
    // Each piece starts where the one before it ends.
    run.slice(1).forEach((piece, i: number): void => close(piece.minX, run[i]?.maxX ?? NaN));
  }
});

test("keeps the NKBA aisle for one cook, refusing a room that fits only that for two", (): void => {
  const run = spans(requireArchetypeFixture(createKitchenKit({ room: { width: 6, depth: 4 } })(context(undefined))));
  // Front of the deepest worked piece, from the -z wall.
  const front: number = Math.max(...run.slice(1).map(({ box }) => box.max.z - box.min.z));
  // Between the one-cook 1.067 m and the two-cook 1.219 m aisle.
  const depth: number = front + 1.15;
  assert.doesNotThrow(() => requireArchetypeFixture(createKitchenKit({ room: { width: 6, depth } })(context(undefined))));
  assert.match(
    requireFurnishingRefusal(createKitchenKit({ room: { width: 6, depth }, cooks: 2 })(context(undefined))).reason,
    /^kitchen (counter-1|range|counter-2) work aisle clearance is outside the usable room$/,
  );
});
