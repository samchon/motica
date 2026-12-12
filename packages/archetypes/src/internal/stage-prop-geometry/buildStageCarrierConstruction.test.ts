import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import { isArchetypeError } from "../seeded-parameters/isArchetypeError";
import type { AutoMovieArchetypeHolster } from "../../weapons/AutoMovieArchetypeHolster";
import { buildStageCarrierConstruction } from "./buildStageCarrierConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function carrier(kind: AutoMovieArchetypeHolster.Kind, params: Omit<AutoMovieArchetypeHolster.IParams, "kind">, seed: number = 1) {
  return requireArchetypeFixture(buildStageCarrierConstruction(kind, params, seed, (builder, _d, slots): void => {
    for (let k: number = 0; k <= slots; k++) builder.ball(`cell${k}`, 0.01, AutoMovieEngineVector3.create(0, 0.01 + 0.02 * k, 0));
  }));
}

function slots(archetype: ReturnType<typeof carrier>): number {
  return archetype.parts.length - 1;
}

test("hands the build a quiver's twelve slots unless a whole count from one to fifty is asked", (): void => {
  assert.equal(slots(carrier("quiver", {})), 12);
  for (const count of [1, 33, 50]) assert.equal(slots(carrier("quiver", { slots: count })), count);
  for (const count of [0, 51, 2.5])
    assert.throws((): unknown => carrier("quiver", { slots: count }), (error: unknown): boolean => isArchetypeError(error) && error.axis === "slots", `${count}`);
});

test("hands a slotless carrier none, and refuses slots on it", (): void => {
  assert.equal(slots(carrier("holster", {})), 0);
  assert.throws((): unknown => carrier("holster", { slots: 1 }), (error: unknown): boolean => isArchetypeError(error) && error.axis === "slots");
});

test("weighs the carrier at its drawn mass", (): void => {
  const holster = carrier("holster", {}, 4);
  assert.equal(holster.properties.mass, holster.dimensions.mass);
});
