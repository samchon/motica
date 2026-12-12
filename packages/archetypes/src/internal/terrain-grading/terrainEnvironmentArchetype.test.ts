import assert from "node:assert/strict";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { test } from "vitest";
import type {
  IAutoMovieColor,
  IAutoMovieEnvironmentContribution,
  IAutoMovieEnvironmentModule,
  IAutoMovieTerrainRecipe,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineSpace } from "@automovie/engine";

import { terrainEnvironmentArchetype } from "./terrainEnvironmentArchetype";

const FRAME: IAutoMovieTransform = { translation: { x: 100, y: 1, z: 200 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };
function context(frame: IAutoMovieTransform): IAutoMovieEnvironmentModule.IContext {
  return { id: "terrain", seed: 1, frame, anchor: () => ({ success: true, value: frame }) };
}
const GRASS: IAutoMovieColor = { r: 0.2, g: 0.5, b: 0.2, a: null, hex: null };
function square(x: number, z: number, side: number): IAutoMovieTerrainRecipe.IXzPoint[] {
  return [
    { x, z },
    { x: x + side, z },
    { x: x + side, z: z + side },
    { x, z: z + side },
  ];
}
/** A level 40 by 30 m parcel with a lawn, a pond 0.5 m down, a lane across it and a bench. */
const RECIPE: IAutoMovieTerrainRecipe = {
  size: { width: 40, depth: 30 },
  regions: { lawn: { outline: square(2, 2, 4), color: GRASS } },
  water: { pond: { outline: square(30, 20, 4), height: -0.5 } },
  paths: { lane: { points: [{ x: 5, z: 15 }, { x: 35, z: 15 }], width: 2 } },
  amenities: { bench: { x: 20, z: 5 } },
};
const BUILT: IAutoMovieEnvironmentContribution = requireArchetypeFixture(terrainEnvironmentArchetype(RECIPE)(context(FRAME)));

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3): void {
  assert.ok(
    actual !== undefined && Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-9,
    JSON.stringify(actual),
  );
}

test("walks the ground and its regions but not its water, each surface on its own level", (): void => {
  const surfaces = BUILT.surfaces ?? [];
  const lawn = surfaces.find(({ id }) => id === "terrain/regions/lawn");
  const pond = surfaces.find(({ id }) => id === "terrain/water/pond");
  assert.equal(lawn?.walkable, true);
  assert.equal(pond?.walkable, false);
  assert.deepEqual(pond?.height, { kind: "constant", value: 0.5 });
  assert.equal(surfaces.find(({ id }) => id === "terrain/ground")?.walkable, true);
});

test("routes each path through its world waypoints at its width, framed at both ends on the ground", (): void => {
  assert.deepEqual(BUILT.routes, [
    {
      id: "terrain/paths/lane",
      waypoints: [
        { x: 105, z: 215 },
        { x: 135, z: 215 },
      ],
      allowedFormationWidth: 2,
    },
  ]);
  near(BUILT.anchors?.["paths/lane/start"]?.translation, { x: 105, y: 1, z: 215 });
  near(BUILT.anchors?.["paths/lane/end"]?.translation, { x: 135, y: 1, z: 215 });
});

test("rests each amenity on the ground at its world plan point", (): void => {
  near(BUILT.anchors?.["amenities/bench"]?.translation, { x: 120, y: 1, z: 205 });
});

test("refuses a turned frame, a degenerate extent or tolerance, and an amenity off the land", (): void => {
  const turned: IAutoMovieTransform = { ...FRAME, rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 } };
  assert.match(reason(terrainEnvironmentArchetype(RECIPE)(context(turned))), /must be placed without rotation/);
  assert.match(
    reason(terrainEnvironmentArchetype({ ...RECIPE, size: { width: 0, depth: 30 } })(context(FRAME))),
    /representable positive extent and mesh tolerance/,
  );
  assert.match(reason(terrainEnvironmentArchetype({ ...RECIPE, meshTolerance: 0 })(context(FRAME))), /representable positive extent and mesh tolerance/);
  const offLand = terrainEnvironmentArchetype({ ...RECIPE, amenities: { dock: { x: 32, z: 22 } } })(context(FRAME));
  assert.match(
    reason(offLand),
    /amenity "terrain\/amenities\/dock" must rest on parcel land/,
  );
  assert.ok(offLand.value?.spaces?.length === 1);
  assert.equal(offLand.value.anchors?.["amenities/dock"], undefined);
});

test("plants a wood on noise relief clear of a path's corridor, every tree on the ground", (): void => {
  // A 30 by 20 m stand at 4 m spacing crossed along z = 15 by a 2 m path.
  const stand: IAutoMovieTerrainRecipe.IWoods = {
    outline: [
      { x: 5, z: 5 },
      { x: 35, z: 5 },
      { x: 35, z: 25 },
      { x: 5, z: 25 },
    ],
    spacing: 4,
  };
  const relief: IAutoMovieTerrainRecipe = {
    size: { width: 40, depth: 30 },
    relief: { kind: "noise", amplitude: 1, wavelength: 30, octaves: 2 },
    woods: { stand },
  };
  const trail: IAutoMovieTerrainRecipe = { ...relief, paths: { trail: { points: [{ x: 2, z: 15 }, { x: 38, z: 15 }], width: 2 } } };
  const plant = (recipe: IAutoMovieTerrainRecipe, seed: number = 1) => {
    const built: IAutoMovieEnvironmentContribution = requireArchetypeFixture(terrainEnvironmentArchetype(recipe)({ ...context(FRAME), seed }));
    const set = built.instanceSets?.find(({ id }) => id === "terrain/woods/stand");
    assert.ok(set !== undefined && set.layout.kind === "explicit");
    return { built, set, trees: set.layout.transforms };
  };
  const { built, set, trees } = plant(trail);
  const trunk: number = Math.max(
    ...(built.models ?? [])
      .filter(({ id }) => id.startsWith("terrain/woods/stand/"))
      .map(({ parts }) => {
        const part = parts.find(({ id }) => id.endsWith("trunk"));
        return part?.geometry.type === "primitive" && part.geometry.shape.type === "cylinder" ? part.geometry.shape.radius : Number.NaN;
      }),
  );
  assert.ok(trees.length > 0 && trunk > 0);
  for (const tree of trees) assert.ok(Math.abs(tree.translation.z + set.anchor.z - (FRAME.translation.z + 15)) > 1 + trunk, JSON.stringify(tree.translation));
  // The path only clears the sites it touches: every remaining tree keeps its site in the pathless wood.
  const open = plant(relief).trees;
  assert.ok(open.length > trees.length);
  for (const tree of trees) assert.ok(open.some((other) => other.id === tree.id && other.translation.x === tree.translation.x && other.translation.z === tree.translation.z), tree.id);
  const ground = (built.surfaces ?? []).find(({ id }) => id.startsWith("terrain/ground"));
  assert.ok(ground?.height !== undefined);
  const heightAt = AutoMovieEngineSpace.prepareSurfaceHeightAt({ height: ground.height });
  for (const tree of trees)
    assert.ok(Math.abs(set.anchor.y + tree.translation.y - heightAt(set.anchor.x + tree.translation.x, set.anchor.z + tree.translation.z)) <= 1e-12, tree.id);
  assert.ok(new Set(trees.map(({ translation }) => translation.y)).size > 1, "the relief lifts trees to more than one height");
  assert.equal(JSON.stringify(plant(trail).set), JSON.stringify(set));
  assert.notEqual(JSON.stringify(plant(trail, 2).trees), JSON.stringify(trees));
  const full = terrainEnvironmentArchetype({ ...trail, woods: { stand: { ...stand, count: trees.length + 1 } } })(context(FRAME));
  assert.match(reason(full), new RegExp(`\(${trees.length} sites fit\)`));
  assert.equal(full.value?.instanceSets?.find(({ id }) => id === "terrain/woods/stand")?.count, trees.length);
});

function reason(result: IAutoMovieEnvironmentModule.IResult): string {
  assert.ok(!result.success);
  return result.errors[0]!.reason;
}
