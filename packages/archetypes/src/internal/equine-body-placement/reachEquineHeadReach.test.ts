import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieQuaternion, IAutoMovieVector3 } from "@automovie/interface";

import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import type { IEquineHeadReachBars } from "./IEquineHeadReachBars";
import { reachEquineHeadReach } from "./reachEquineHeadReach";

describe("reachEquineHeadReach", (): void => {
  // A quarter turn about +X carries each bar's +Y forward onto +Z.
  const forward: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(90);
  const identity: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
  // The neck 0.7 m from root to poll, the head 0.5 m to the muzzle's surface.
  const bars: IEquineHeadReachBars = {
    root: { x: 0, y: 1.5, z: 0.5 },
    neck: forward,
    poll: { x: 0, y: 1.5, z: 1.2 },
    head: forward,
    muzzle: 0.5,
    body: identity,
  };
  const ahead = (z: number): IAutoMovieVector3 => AutoMovieEngineVector3.add(bars.root, { x: 0, y: 0, z });
  /** A bar's axis once turned. */
  const axis = (turn: IAutoMovieQuaternion, bar: IAutoMovieQuaternion): IAutoMovieVector3 =>
    AutoMovieEngineQuaternion.rotateVector(turn, AutoMovieEngineQuaternion.rotateVector(bar, { x: 0, y: 1, z: 0 }));

  test("needs no turn for a target at full stretch straight ahead", (): void => {
    const turn = requireArchetypeFixture(reachEquineHeadReach(bars, ahead(1.2), 0, "horse"));
    assert.ok(Math.abs(Math.abs(turn.neck.w) - 1) <= 1e-9);
    assert.ok(Math.abs(Math.abs(turn.head.w) - 1) <= 1e-9);
  });

  test("bends the poll up, or down under the line, by the two links' closed form", (): void => {
    const distance: number = 0.9;
    // The law of cosines in the triangle of the root, the poll and the target.
    const elevation: number = Math.acos((0.7 ** 2 + distance ** 2 - 0.5 ** 2) / (2 * 0.7 * distance));
    const over = requireArchetypeFixture(reachEquineHeadReach(bars, ahead(distance), 0, "horse"));
    const under = requireArchetypeFixture(reachEquineHeadReach(bars, ahead(distance), 0, "horse", true));
    assert.ok(AutoMovieEngineVector3.distance(axis(over.neck, bars.neck), { x: 0, y: Math.sin(elevation), z: Math.cos(elevation) }) <= 1e-9);
    assert.ok(AutoMovieEngineVector3.distance(axis(under.neck, bars.neck), { x: 0, y: -Math.sin(elevation), z: Math.cos(elevation) }) <= 1e-9);
    // The head then points from the poll at the target.
    const poll: IAutoMovieVector3 = { x: 0, y: 0.7 * Math.sin(elevation), z: 0.7 * Math.cos(elevation) };
    const towards: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(AutoMovieEngineVector3.subtract({ x: 0, y: 0, z: distance }, poll));
    assert.ok(AutoMovieEngineVector3.distance(axis(over.head, bars.head), towards) <= 1e-9);
  });

  test("holds a clearance by lengthening the head's link", (): void => {
    // With a 0.1 m gap the reach stretches to 1.3 m.
    const turn = requireArchetypeFixture(reachEquineHeadReach(bars, ahead(1.3), 0.1, "horse"));
    assert.ok(Math.abs(Math.abs(turn.neck.w) - 1) <= 1e-9);
  });

  test("refuses a target outside the two links' band", (): void => {
    for (const z of [0.1, 1.3])
      assertArchetypeRefused(reachEquineHeadReach(bars, ahead(z), 0, "horse"), { axis: "target" }, `z = ${z}`);
  });
});
