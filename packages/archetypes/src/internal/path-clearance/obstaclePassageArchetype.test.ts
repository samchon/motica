import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieCrowdAgent, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeTrajectoryPlan } from "../test/archetypes/archetypeTrajectoryPlan";
import type { AutoMovieArchetypePassage } from "../../core/AutoMovieArchetypePassage";
import { obstaclePassageArchetype } from "./obstaclePassageArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const ROUNDING: number = 32 * Number.EPSILON;
// A four-second run along +X at 1 m/s from x = -2, heading 90 degrees.
const PLAN = archetypeTrajectoryPlan(
  (seconds: number): IAutoMovieVector3 => ({ x: -2 + seconds, y: 0, z: 0 }),
  (): number => 90,
  4,
  1,
);
const RECTANGLE: AutoMovieArchetypePassage.IParticipant = {
  id: "cart",
  plan: PLAN,
  footprint: {
    outline: [
      { x: -1, y: 2, z: -2 },
      { x: 1, y: 2, z: -2 },
      { x: 1, y: 2, z: 2 },
      { x: -1, y: 2, z: 2 },
    ],
    radius: 0,
  },
  margin: 0.25,
};

test("grows a polygon by its margin on all four sides on the floor", (): void => {
  const obstacle: IAutoMovieCrowdAgent.IObstacle = requireArchetypeFixture(obstaclePassageArchetype(RECTANGLE));
  const corners: readonly IAutoMovieVector3[] = [
    { x: -1.25, y: 0, z: -2.25 },
    { x: 1.25, y: 0, z: -2.25 },
    { x: 1.25, y: 0, z: 2.25 },
    { x: -1.25, y: 0, z: 2.25 },
  ];
  assert.equal(obstacle.footprint.length, corners.length);
  for (const corner of corners)
    assert.ok(
      obstacle.footprint.some((point: IAutoMovieVector3): boolean => distance(point, corner) <= ROUNDING),
      `missing corner ${JSON.stringify(corner)}`,
    );
});

test("reads the obstacle's world placement in any time order", (): void => {
  const obstacle: IAutoMovieCrowdAgent.IObstacle = requireArchetypeFixture(obstaclePassageArchetype(RECTANGLE));
  for (const [seconds, x] of [
    [3, 1],
    [1, -1],
  ] satisfies [number, number][]) {
    const at = obstacle.motion!(seconds);
    assert.ok(Math.abs(at.yaw - 90) <= 90 * ROUNDING, `yaw ${at.yaw}`);
    assert.ok(distance(at.position, { x, y: 0, z: 0 }) <= ROUNDING);
  }
});

test("refuses a rounded footprint for a steering polygon", (): void => {
  const result = obstaclePassageArchetype({
    ...RECTANGLE,
    footprint: { outline: [{ x: 0, y: 0, z: 0 }], radius: 0.25 },
  });
  assert.equal(result.success, false);
  assert.equal(result.errors[0]?.domain, "archetype");
  assert.equal(result.errors[0]?.axis, "footprint.radius");
});

function distance(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}
