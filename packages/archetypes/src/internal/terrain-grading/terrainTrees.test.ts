import assert from "node:assert/strict";
import { expect, test } from "vitest";
import type { IAutoMovieArchetypeError, IAutoMovieEnvironmentModule, IAutoMovieTerrainRecipe } from "@automovie/interface";

import { deriveArchetypeSeed } from "../seeded-parameters/deriveArchetypeSeed";
import { createTreeArchetype } from "../vegetation-geometry/createTreeArchetype";
import { bakeTerrainHeight } from "./bakeTerrainHeight";
import { terrainTrees } from "./terrainTrees";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const CONTEXT: IAutoMovieEnvironmentModule.IContext = {
  id: "park",
  seed: 5,
  frame: { translation: { x: 100, y: 0, z: 200 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
  anchor: (id: string) => {
    throw new Error(`no anchor ${id}`);
  },
};
const GROUND = requireArchetypeFixture(bakeTerrainHeight("park", { x: 100, y: 0, z: 200 }, { width: 60, depth: 40 }, 10, 1e-9, () => 0));
const recipe = (trees: IAutoMovieTerrainRecipe.ITrees): IAutoMovieTerrainRecipe => ({ size: { width: 60, depth: 40 }, trees: { grove: trees } });
const open = (): null => null;

test("scatters a grove about its parcel point in world space, from one oak prototype", (): void => {
  const { instanceSets, models } = requireArchetypeFixture(terrainTrees(CONTEXT, recipe({ center: { x: 30, z: 20 }, radius: 8, count: 12, scale: 1.5 }), GROUND, open));
  const [grove] = instanceSets;
  assert.ok(grove);
  assert.equal(grove.id, "park/trees/grove");
  assert.equal(grove.model, "park/trees/grove/prototype");
  assert.deepEqual(models.map(({ id }) => id), ["park/trees/grove/prototype"]);
  assert.deepEqual(grove.anchor, { x: 130, y: 0, z: 220 });
  assert.equal(grove.count, 12);
  assert.deepEqual(grove.variation.scale, { min: 1.5, max: 1.5 });
  assert.ok(grove.layout.kind === "scatter" && grove.layout.radius === 8);
});

test("checks protected features out to the grove's radius plus half a scaled trunk", (): void => {
  let reach: number = NaN;
  assert.ok(terrainTrees(CONTEXT, recipe({ center: { x: 30, z: 20 }, radius: 8, count: 1, scale: 2 }), GROUND, (_, radius) => {
    reach = radius;
    return null;
  }).success);
  // The grove's oak is drawn from the scene seed under "trees" and its name.
  const { dbh } = requireArchetypeFixture(createTreeArchetype({ kind: "whiteOak" }, deriveArchetypeSeed(5, "trees", "grove"))).dimensions;
  assert.ok(dbh !== undefined);
  assert.ok(Math.abs(reach - (8 + (dbh * 2) / 2)) <= 1e-12, `${reach}`);
  assert.match(refused(terrainTrees(CONTEXT, recipe({ center: { x: 30, z: 20 }, radius: 8, count: 1 }), GROUND, () => "pond")).reason, /can reach protected feature "pond"/);
});

test("refuses a count outside 1 to 100,000, and a grove past the parcel's edge", (): void => {
  for (const count of [0, 100_001])
    expect(refused(terrainTrees(CONTEXT, recipe({ center: { x: 30, z: 20 }, radius: 8, count }), GROUND, open))).toMatchObject({
      domain: "archetype",
      axis: "trees.grove.count",
      value: count,
      feasible: { kind: "range", minimum: 1, maximum: 100_000, unit: "" },
    });
  assert.match(refused(terrainTrees(CONTEXT, recipe({ center: { x: 5, z: 20 }, radius: 8, count: 3 }), GROUND, open)).reason, /must fit inside the parcel/);
  assert.match(refused(terrainTrees(CONTEXT, recipe({ center: { x: 30, z: 20 }, radius: 0, count: 3 }), GROUND, open)).reason, /positive radius and scale/);
});

test("keeps only the valid grove alongside every invalid disk dimension", (): void => {
  const result: ReturnType<typeof terrainTrees> = terrainTrees(CONTEXT, {
    size: { width: 60, depth: 40 },
    trees: {
      dry: { center: { x: 12, z: 12 }, radius: 0, scale: -1, count: 0 },
      live: { center: { x: 30, z: 20 }, radius: 6, count: 8 },
    },
  }, GROUND, open);
  assert.ok(!result.success);
  assert.deepEqual(
    result.errors.map((error: IAutoMovieArchetypeError): string => error.axis),
    ["trees.dry.radius", "trees.dry.scale", "trees.dry.count"],
  );
  assert.ok(result.value !== null);
  assert.equal(result.value.models.length, 1);
  assert.equal(result.value.models[0]!.id, "park/trees/live/prototype");
  assert.equal(result.value.instanceSets.length, 1);
  assert.equal(result.value.instanceSets[0]!.id, "park/trees/live");
  assert.equal(result.value.instanceSets[0]!.count, 8);
});

function refused(result: ReturnType<typeof terrainTrees>) {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  return result.errors[0]!;
}
