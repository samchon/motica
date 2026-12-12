import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { placePassageSearch } from "./placePassageSearch";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

// 12 m along the heading at 3 m/s, from (1, 2).
const plan = (heading: number): AutoMovieArchetypeTrajectory.IPlan =>
  readArchetypeOperation(AutoMovieArchetypeTrajectory.plan("cart", {
    start: { x: 1, z: 2, heading },
    legs: [{ kind: "straight", length: 12 }],
    cruise: 3,
    startSpeed: 3,
    endSpeed: 3,
  }));
const close = (a: number, b: number, what: string): void => assert.ok(Math.abs(a - b) <= 1e-12, `${what}: ${a} is not ${b}`);

test("carries a body's outline to its planned place, turned by its heading and flattened to the ground", (): void => {
  for (const heading of [0, 90]) {
    const at = plan(heading).at(2).placement;
    const outline = [
      { x: 0.5, y: 1.2, z: 0 },
      { x: 0, y: -0.3, z: 0.25 },
    ];
    const placed = placePassageSearch(plan(heading), outline, 2);
    assert.equal(placed.length, 2);
    for (const [k, corner] of placed.entries()) {
      const local = outline[k];
      assert.ok(local);
      assert.equal(corner.y, 0);
      // Rigid in plan: each corner keeps its horizontal distance from the placement's origin.
      close(Math.hypot(corner.x - at.translation.x, corner.z - at.translation.z), Math.hypot(local.x, local.z), `${heading} corner ${k}`);
    }
    // The two corners keep their spacing.
    const [a, b] = placed;
    assert.ok(a && b);
    close(Math.hypot(a.x - b.x, a.z - b.z), Math.hypot(0.5, 0.25), `${heading} spacing`);
  }
});

test("places nothing for an empty outline", (): void => {
  assert.deepEqual(placePassageSearch(plan(0), [], 1), []);
});
