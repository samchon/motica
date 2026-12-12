import assert from "node:assert/strict";
import { expect, test } from "vitest";
import type { IAutoMovieArchetypeError, IAutoMovieEnvironmentModule, IAutoMovieTerrainRecipe } from "@automovie/interface";

import { bakeTerrainHeight } from "./bakeTerrainHeight";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { terrainWoods } from "./terrainWoods";

const CONTEXT: IAutoMovieEnvironmentModule.IContext = {
  id: "park",
  seed: 9,
  frame: { translation: { x: 100, y: 0, z: 200 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
  anchor: (id: string) => {
    throw new Error(`no anchor ${id}`);
  },
};
const GROUND = requireArchetypeFixture(bakeTerrainHeight("park", { x: 100, y: 0, z: 200 }, { width: 60, depth: 40 }, 10, 1e-9, () => 0));
const OUTLINE = [
  { x: 5, z: 5 },
  { x: 40, z: 5 },
  { x: 40, z: 30 },
  { x: 5, z: 30 },
];
const recipe = (woods: Partial<IAutoMovieTerrainRecipe.IWoods>): IAutoMovieTerrainRecipe => ({
  size: { width: 60, depth: 40 },
  woods: { stand: { outline: OUTLINE, spacing: 3, ...woods } },
});
const open = (): null => null;

function sites(woods: Partial<IAutoMovieTerrainRecipe.IWoods>): { x: number; z: number; prototype: string }[] {
  const [stand] = requireArchetypeFixture(terrainWoods(CONTEXT, recipe(woods), GROUND, open)).instanceSets;
  assert.ok(stand?.layout.kind === "explicit");
  return stand.layout.transforms.map(({ translation, prototype }) => ({ x: translation.x, z: translation.z, prototype: prototype ?? "" }));
}

test("keeps every planted pair at least the spacing apart, inside the outline", (): void => {
  // Cells of 1.5 s jittered by at most s / 4 a side leave neighbours at least s apart.
  const planted = sites({});
  assert.ok(planted.length > 20, `${planted.length}`);
  for (const [i, a] of planted.entries()) {
    assert.ok(a.x > 5 && a.x < 40 && a.z > 5 && a.z < 30, JSON.stringify(a));
    for (const b of planted.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 3 - 1e-12, `${JSON.stringify(a)} ${JSON.stringify(b)}`);
  }
});

test("plants the first count sites of the same draw, from each weighted species' prototype", (): void => {
  const all = sites({ species: { whiteOak: 1, douglasFir: 1 } });
  assert.deepEqual(sites({ species: { whiteOak: 1, douglasFir: 1 }, count: 5 }), all.slice(0, 5));
  assert.ok(all.some(({ prototype }) => prototype === "whiteOak") && all.some(({ prototype }) => prototype === "douglasFir"));
  const { models } = requireArchetypeFixture(terrainWoods(CONTEXT, recipe({ species: { whiteOak: 1, douglasFir: 1 } }), GROUND, open));
  assert.deepEqual(models.map(({ id }) => id), ["park/woods/stand/whiteOak", "park/woods/stand/douglasFir"]);
});

test("skips sites a protected feature reaches", (): void => {
  const planted = sites({});
  const [stand] = requireArchetypeFixture(terrainWoods(CONTEXT, recipe({}), GROUND, ({ x }) => (x < 120 ? "pond" : null))).instanceSets;
  assert.ok(stand?.layout.kind === "explicit");
  assert.ok(stand.layout.transforms.every(({ translation }) => translation.x + 100 >= 120));
  assert.ok(stand.layout.transforms.length < planted.length);
});

test("refuses a bad spacing, scale, species, outline or count", (): void => {
  assert.match(refused({ spacing: 0 }).reason, /need a positive spacing/);
  assert.match(refused({ scale: 0 }).reason, /need a positive scale/);
  assert.match(refused({ species: { whiteOak: 0 } }).reason, /need positive weights/);
  assert.match(refused({ outline: [{ x: 0, z: 5 }, { x: 40, z: 5 }, { x: 40, z: 30 }] }).reason, /strictly inside the parcel/);
  for (const count of [0, 100_001])
    expect(refused({ count })).toMatchObject({
      domain: "archetype",
      axis: "woods.stand.count",
      value: count,
    });
  const full = terrainWoods(CONTEXT, recipe({ count: 10_000 }), GROUND, open);
  assert.ok(!full.success);
  expect(full.errors[0]).toMatchObject({ domain: "archetype", axis: "woods.stand.count" });
  assert.equal(full.value?.instanceSets[0]?.count, sites({}).length);
});

test("reports all independent wood inputs before allocating the grid", (): void => {
  const result: ReturnType<typeof terrainWoods> = terrainWoods(CONTEXT, recipe({
    spacing: 0,
    scale: -1,
    count: 0,
    outline: [{ x: 0, z: 5 }, { x: 40, z: 5 }, { x: 40, z: 30 }],
    species: { whiteOak: 0 },
  }), GROUND, open);
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.deepEqual(
    result.errors.map((error: IAutoMovieArchetypeError): string => error.axis),
    ["woods.stand.spacing", "woods.stand.scale", "woods.stand.count",
      "woods.stand.outline", "woods.stand.species"],
  );
});

function refused(woods: Partial<IAutoMovieTerrainRecipe.IWoods>) {
  const result = terrainWoods(CONTEXT, recipe(woods), GROUND, open);
  assert.ok(!result.success);
  assert.equal(result.value, null);
  return result.errors[0]!;
}
