import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertBuildingRefusal } from "./assertBuildingRefusal";
import { draftBuildingRegion } from "./draftBuildingRegion";
import type { IBuildingPlansLevel } from "./IBuildingPlansLevel";
import type { IBuildingPlansRoom } from "./IBuildingPlansRoom";
import { prepareBuildingStair } from "./prepareBuildingStair";

function room(id: string): IBuildingPlansRoom {
  const region = requireArchetypeFixture(draftBuildingRegion({ type: "rectangle", value: { x: 0, z: 0, width: 6, depth: 4 } }, id));
  return { id, region, support: region };
}

function levels(): IBuildingPlansLevel[] {
  return [
    { id: "ground", elevation: 0, height: 2.8, rooms: [room("hall")], openings: [] },
    { id: "upper", elevation: 3.16, height: 2.6, rooms: [room("landing")], openings: [] },
  ];
}

const STAIR: AutoMovieArchetypeEnvironment.IBuildingStair = {
  id: "main",
  from: { level: "ground", room: "hall" },
  to: { level: "upper", room: "landing" },
  run: { from: { x: 1, z: 1 }, to: { x: 5, z: 1 } },
  width: 1,
  steps: 18,
};

test("resolves the rooms, landing endpoints and the lower clear height", (): void => {
  const plan: IBuildingPlansLevel[] = levels();
  const stair = requireArchetypeFixture(prepareBuildingStair(STAIR, plan));
  assert.deepEqual(stair, {
    id: "main",
    rooms: ["ground/hall", "upper/landing"],
    endpoints: [
      { x: 1, y: 0, z: 1 },
      { x: 5, y: 3.16, z: 1 },
    ],
    width: 1,
    steps: 18,
    clearHeight: 2.6,
  });
});

test("cuts the same run-by-width corridor from the lower ceiling and the upper floor", (): void => {
  const plan: IBuildingPlansLevel[] = levels();
  assert.ok(prepareBuildingStair(STAIR, plan).success);
  const hall: IBuildingPlansRoom | undefined = plan[0]?.rooms[0];
  const landing: IBuildingPlansRoom | undefined = plan[1]?.rooms[0];
  assert.ok(hall?.ceiling && landing?.floor);
  assert.equal(hall.floor, undefined);
  assert.equal(landing.ceiling, undefined);
  for (const slab of [hall.ceiling, landing.floor]) {
    assert.ok(nclose(slab.region.area, 24 - 4 * 1, 1e-12));
    const hole = slab.rings[1];
    assert.ok(hole);
    const xs: number[] = hole.map((p): number => p.x);
    const zs: number[] = hole.map((p): number => p.y);
    assert.deepEqual([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], [1, 5, 0.5, 1.5]);
  }
});

test("refuses rooms that are not on adjacent ascending levels", (): void => {
  assertBuildingRefusal(
    prepareBuildingStair({ ...STAIR, from: STAIR.to, to: STAIR.from }, levels()),
    /^building\.stairs\.main must name rooms on adjacent levels in ascending order$/,
  );
  assertBuildingRefusal(
    prepareBuildingStair({ ...STAIR, to: { level: "upper", room: "attic" } }, levels()),
    /must name rooms on adjacent levels/,
  );
});

test("refuses a nonpositive width or a zero-length run", (): void => {
  assertBuildingRefusal(prepareBuildingStair({ ...STAIR, width: 0 }, levels()), /^building\.stairs\.main\.width must be positive$/);
  assertBuildingRefusal(
    prepareBuildingStair({ ...STAIR, run: { from: { x: 1, z: 1 }, to: { x: 1, z: 1 } } }, levels()),
    /^building\.stairs\.main\.run must be positive$/,
  );
});
