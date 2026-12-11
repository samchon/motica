import assert from "node:assert/strict";
import { assertArchetypeRefusalReason } from "../test/archetypes/assertArchetypeRefusalReason";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { test } from "vitest";
import type { IAutoMovieEnvironmentModule, IAutoMoviePlanarPoint, IAutoMovieTransform } from "@automovie/interface";

import type { ITerrainGradePad } from "./ITerrainGradePad";
import { prepareTerrainGradePath } from "./prepareTerrainGradePath";

function frame(x: number, y: number, z: number): IAutoMovieTransform {
  return { translation: { x, y, z }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };
}

const CONTEXT: IAutoMovieEnvironmentModule.IContext = {
  id: "terrain",
  seed: 1,
  frame: frame(0, 0, 0),
  anchor: (id: string) => {
    if (id === "gate") return { success: true, value: frame(20, 3, 0) };
    throw new Error(`No anchor ${id}`);
  },
};
/** Ground rising 0.1 m per metre along +X. */
const BASE = ({ x }: { x: number; z: number }): number => 0.1 * x;
const NO_PAD = (): ITerrainGradePad | undefined => undefined;

test("takes free waypoints from the ground and anchored ones from their frames, landing at each anchor", (): void => {
  const path = requireArchetypeFixture(prepareTerrainGradePath(CONTEXT, "lane", { points: [{ x: 0, z: 0 }, { x: 10, z: 0 }, { anchor: "gate" }], width: 2 }, BASE, NO_PAD));
  assert.equal(path.id, "terrain/paths/lane");
  assert.deepEqual(path.points, [
    { x: 0, y: 0, z: 0 },
    { x: 10, y: 1, z: 0 },
    { x: 20, y: 3, z: 0 },
  ]);
  assert.deepEqual(path.fixed, [false, false, true]);
  assert.deepEqual([path.radius, path.shoulder, path.maxSlope], [1, 1, undefined]);
  // Landings are the radius or a quarter of the run, whichever is shorter, at fixed ends only.
  assert.deepEqual(
    path.segments.map(({ length, fromLanding, toLanding }) => [length, fromLanding, toLanding]),
    [
      [10, 0, 0],
      [10, 0, 1],
    ],
  );
});

test("levels a waypoint on a pad's apron at the pad's height", (): void => {
  const pad: ITerrainGradePad = { id: "terrain/pads/yard", outline: [], height: 2, shoulder: 1, cut: false };
  const path = requireArchetypeFixture(prepareTerrainGradePath(CONTEXT, "lane", { points: [{ x: 0, z: 0 }, { x: 10, z: 0 }], width: 2 }, BASE, ({ x }) => (x === 0 ? pad : undefined)));
  assert.equal(path.points[0]?.y, 2);
  assert.deepEqual(path.fixed, [true, false]);
});

test("refuses a short path, bad widths, a negative limit, a run-less segment and a slope over the limit", (): void => {
  for (const recipe of [
    { points: [{ x: 0, z: 0 }], width: 2 },
    { points: [{ x: 0, z: 0 }, { x: 1, z: 0 }], width: 0 },
    { points: [{ x: 0, z: 0 }, { x: 1, z: 0 }], width: 2, shoulder: 0 },
    { points: [{ x: 0, z: 0 }, { x: 1, z: 0 }], width: 2, maxSlope: -1 },
  ])
    assertArchetypeRefusalReason(prepareTerrainGradePath(CONTEXT, "lane", recipe, BASE, NO_PAD), /requires at least two waypoints, positive widths/);
  assertArchetypeRefusalReason(prepareTerrainGradePath(CONTEXT, "lane", { points: [{ x: 0, z: 0 }, { x: 0, z: 0 }], width: 2 }, BASE, NO_PAD),
    /segment 0 has no horizontal run/,
  );
  // The ground rises 0.1 per metre: a 0.05 limit refuses it.
  assertArchetypeRefusalReason(prepareTerrainGradePath(CONTEXT, "lane", { points: [{ x: 0, z: 0 }, { x: 10, z: 0 }], width: 2, maxSlope: 0.05 }, BASE, NO_PAD),
    /segment 0 requires slope 0\.1 between its waypoint constraints \(limit 0\.05\)/,
  );
});

test("refuses an anchored waypoint whose height departs from the pad it stands on", (): void => {
  const pad: ITerrainGradePad = { id: "terrain/pads/yard", outline: [], height: 2, shoulder: 1, cut: false };
  assertArchetypeRefusalReason(prepareTerrainGradePath(CONTEXT, "lane", { points: [{ x: 0, z: 0 }, { anchor: "gate" }], width: 2 }, BASE, ({ x }: IAutoMoviePlanarPoint): ITerrainGradePad | undefined => (x === 20 ? pad : undefined)),
    /waypoint 1 conflicts with the level of "terrain\/pads\/yard"/,
  );
});
