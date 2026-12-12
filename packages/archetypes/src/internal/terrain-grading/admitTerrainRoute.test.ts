import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineSpace } from "@automovie/engine";
import type { IAutoMovieFootprint, IAutoMovieHeightRule, IAutoMovieVector3 } from "@automovie/interface";

import { admitTerrainRoute } from "./admitTerrainRoute";
import { bakeTerrainHeight } from "./bakeTerrainHeight";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const v = (x: number, z: number, y: number = 0): IAutoMovieVector3 => ({ x, y, z });
// A 20 by 10 m parcel with a 4 by 2 m hole at (8..12, 4..6).
const LAND: IAutoMovieFootprint = AutoMovieEngineSpace.surfaceFootprint({
  id: "park/ground",
  kind: "floor",
  polygon: [v(0, 0), v(20, 0), v(20, 10), v(0, 10)],
  holes: [[v(8, 4), v(12, 4), v(12, 6), v(8, 6)]],
});
const FLAT: IAutoMovieHeightRule = requireArchetypeFixture(bakeTerrainHeight("park", v(0, 0), { width: 20, depth: 10 }, 5, 1e-9, () => 0));
// A ramp rising 1 m in 10 m along x: grade 0.1.
const RAMP: IAutoMovieHeightRule = requireArchetypeFixture(bakeTerrainHeight("park", v(0, 0), { width: 20, depth: 10 }, 5, 1e-9, ({ x }) => x / 10));

function path(points: IAutoMovieVector3[], radius: number, maxSlope?: number): Parameters<typeof admitTerrainRoute>[0] {
  return {
    name: "walk",
    id: "park/paths/walk",
    radius,
    shoulder: radius,
    maxSlope,
    points,
    fixed: points.map(() => false),
    segments: points.slice(1).map((to, k) => {
      const from = points[k] ?? to;
      return { from, to, length: Math.hypot(to.x - from.x, to.z - from.z), fromLanding: 0, toLanding: 0 };
    }),
  };
}

test("admits a strip that keeps its width on parcel land and clear of holes", (): void => {
  assert.ok(admitTerrainRoute(path([v(1, 2), v(19, 2)], 0.5), LAND, FLAT).success);
  // The bend passes east of the hole: the strip x 13.5..14.5 clears x <= 12.
  assert.ok(admitTerrainRoute(path([v(1, 2), v(14, 2), v(14, 8.5)], 0.5), LAND, FLAT).success);
});

test("refuses a waypoint off the land, a strip that crosses a hole or the rim, and a turn too near the rim", (): void => {
  assert.match(reason(admitTerrainRoute(path([v(1, 2), v(21, 2)], 0.5), LAND, FLAT)), /waypoint 1 is outside parcel land/);
  assert.match(reason(admitTerrainRoute(path([v(1, 5), v(19, 5)], 0.5), LAND, FLAT)), /segment 0 cannot fit its 1 m width/);
  assert.match(reason(admitTerrainRoute(path([v(1, 0.3), v(19, 0.3)], 0.5), LAND, FLAT)), /segment 0 cannot fit its 1 m width/);
  assert.match(reason(admitTerrainRoute(path([v(1, 2), v(19.8, 2), v(19.8, 8)], 0.5), LAND, FLAT)), /turn 1 cannot fit its 1 m width/);
});

test("refuses a segment steeper than its limit, and a fixed waypoint off the shared ground", (): void => {
  assert.ok(admitTerrainRoute(path([v(1, 2), v(19, 2)], 0.5, 0.1), LAND, RAMP).success);
  assert.match(reason(admitTerrainRoute(path([v(1, 2), v(19, 2)], 0.5, 0.09), LAND, RAMP)), /segment 0 grades to .*, above its limit 0\.09/);
  const pinned = { ...path([v(1, 2, 3), v(19, 2)], 0.5), fixed: [true, false] };
  assert.match(reason(admitTerrainRoute(pinned, LAND, RAMP)), /waypoint 0 needs height 3 m but its shared ground is 0\.1 m/);
});

function reason(result: ReturnType<typeof admitTerrainRoute>): string {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  return result.errors[0]!.reason;
}
