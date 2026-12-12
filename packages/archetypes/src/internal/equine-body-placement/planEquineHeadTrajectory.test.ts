import { qclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";

import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import type { EquineHeadTrajectoryTurnReader } from "./EquineHeadTrajectoryTurnReader";
import type { IEquineHeadReachBars } from "./IEquineHeadReachBars";
import type { IEquineHeadReachTurn } from "./IEquineHeadReachTurn";
import type { IEquineHeadTrajectoryObstacle } from "./IEquineHeadTrajectoryObstacle";
import { planEquineHeadTrajectory } from "./planEquineHeadTrajectory";
import { prepareClearanceEquineHeadTrajectory } from "./prepareClearanceEquineHeadTrajectory";
import { prepareLegEquineHeadTrajectory } from "./prepareLegEquineHeadTrajectory";
import { prepareObstacleEquineHeadTrajectory } from "./prepareObstacleEquineHeadTrajectory";
import { restEquineHeadTrajectory } from "./restEquineHeadTrajectory";

/** An upright neck from y 1 to the poll at 1.6, the head on up to its muzzle at 2.15; +X lateral, +Z forward. */
const BARS: IEquineHeadReachBars = {
  root: { x: 0, y: 1, z: 0 },
  neck: AutoMovieEngineQuaternion.identity(),
  poll: { x: 0, y: 1.6, z: 0 },
  head: AutoMovieEngineQuaternion.identity(),
  muzzle: 0.55,
  body: AutoMovieEngineQuaternion.identity(),
};
const RADII = { neck: 0.12, head: 0.1 };
const START: IEquineHeadReachTurn = restEquineHeadTrajectory();
/** The neck and head laid out flat to the side, toward -X. */
const SIDE = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(90);
const GOAL: IEquineHeadReachTurn = { neck: SIDE, head: SIDE };

function same(p: EquineHeadTrajectoryTurnReader, q: EquineHeadTrajectoryTurnReader, share: number): boolean {
  return qclose(p(share).neck, q(share).neck, 1e-12) && qclose(p(share).head, q(share).head, 1e-12);
}

describe("planEquineHeadTrajectory", (): void => {
  const direct: EquineHeadTrajectoryTurnReader = prepareLegEquineHeadTrajectory(START, GOAL);

  test("takes the direct leg with no obstacle or with a clear one", (): void => {
    const lists: readonly (readonly IEquineHeadTrajectoryObstacle[])[] = [
      [],
      [{ kind: "bar", id: "far", from: { x: 3, y: 0, z: -1 }, to: { x: 3, y: 0, z: 1 }, radius: 0.1 }],
    ];
    for (const obstacles of lists) {
      const path: EquineHeadTrajectoryTurnReader = requireArchetypeFixture(planEquineHeadTrajectory(BARS, RADII, START, GOAL, obstacles, "horse"));
      for (const share of [0, 0.3, 0.5, 1]) assert.ok(same(path, direct, share));
    }
  });

  test("dips forward under a short bar that blocks the direct sweep", (): void => {
    // A short rail across the sweep's middle, 0.5 m out and 0.5 m up from the root.
    const obstacles: IEquineHeadTrajectoryObstacle[] = [
      { kind: "bar", id: "rail", from: { x: -0.5, y: 1.5, z: -0.1 }, to: { x: -0.5, y: 1.5, z: 0.1 }, radius: 0.05 },
    ];
    const clearance = prepareClearanceEquineHeadTrajectory(BARS, RADII, obstacles.map(prepareObstacleEquineHeadTrajectory));
    assert.ok(clearance(direct).gap < 0);
    const path: EquineHeadTrajectoryTurnReader = requireArchetypeFixture(planEquineHeadTrajectory(BARS, RADII, START, GOAL, obstacles, "horse"));
    assert.ok(clearance(path).gap >= 0);
    assert.ok(same(path, direct, 0) && same(path, direct, 1));
    assert.ok(!same(path, direct, 0.5));
  });

  test("refuses when no dip clears", (): void => {
    // A rail through the neck's root blocks every candidate.
    assertArchetypeRefused(
      planEquineHeadTrajectory(BARS, RADII, START, GOAL, [{ kind: "bar", id: "beam", from: { x: -2, y: 1, z: 0 }, to: { x: 2, y: 1, z: 0 }, radius: 0.05 }], "horse"),
      { kind: "articulation", axis: "target" },
    );
  });
});
