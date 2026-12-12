import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeStairs } from "../../architecture/AutoMovieArchetypeStairs";
import { createStairsArchetype } from "./createStairsArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const INCH: number = 0.0254;
const FLIGHT: AutoMovieArchetypeStairs.IParams = {
  steps: 4,
  occupancy: "over50",
  riser: 0.15,
  tread: 0.3,
  railHeight: 0.9,
  railDiameter: 0.04,
  mass: 40,
};

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

test("puts each nosing one riser up and one tread on, the last onto the landing", (): void => {
  const stairs = requireArchetypeFixture(createStairsArchetype(FLIGHT));
  for (const k of [1, 2, 3, 4]) near(stairs.affordance(`step${k}`).frame.translation, { x: 0, y: k * 0.15, z: (k - 1) * 0.3 });
  // The landing is as deep as the flight is wide, here 1.118 m, under the 48 in cap.
  assert.ok(1.118 < 48 * INCH);
  near(stairs.affordance("landing").frame.translation, { x: 0, y: 0.6, z: 0.9 + 1.118 / 2 });
  assert.equal(stairs.properties.mass, 160);
});

test("holds each rail's gripping top the rail height above every nosing", (): void => {
  const stairs = requireArchetypeFixture(createStairsArchetype(FLIGHT));
  const radius: number = 0.02;
  const hyp: number = Math.hypot(0.15, 0.3);
  for (const side of ["leftRail", "rightRail"] satisfies ("leftRail" | "rightRail")[]) {
    const rail = stairs.affordance(side);
    const mid = rail.frame.translation;
    // ADA 505.5: 1.5 in clear between the rail and the flight's edge.
    assert.ok(Math.abs(Math.abs(mid.x) + radius - (1.118 / 2 - 0.038)) <= 1e-12, `${mid.x}`);
    for (const k of [1, 2, 3, 4]) {
      const z: number = (k - 1) * 0.3;
      const axis: number = mid.y + ((z - mid.z) * 0.15) / 0.3;
      // The grip's top lies the radius over the slope's cosine above its axis.
      assert.ok(Math.abs(axis + (radius * hyp) / 0.3 - (k * 0.15 + 0.9)) <= 1e-12, `${side} step ${k}`);
    }
  }
});

test("extends the rail 12 in level past the top nosing", (): void => {
  const stairs = requireArchetypeFixture(createStairsArchetype(FLIGHT));
  const post = stairs.parts.find((part) => part.id === "post-high-left");
  assert.ok(post?.transform);
  assert.ok(Math.abs(post.transform.translation.z - (0.9 + 0.305)) <= 1e-12);
});

test("rails only the side asked for", (): void => {
  const stairs = requireArchetypeFixture(createStairsArchetype({ ...FLIGHT, rail: "left" }));
  const ids = stairs.parts.map(({ id }) => id);
  assert.ok(ids.includes("rail-left"));
  assert.equal(ids.some((id) => id.endsWith("-right")), false);
});

test("refuses a flight of fewer than 2, more than 20 or a fractional number of risers", (): void => {
  for (const steps of [1, 21, 2.5])
    assertArchetypeRefused(createStairsArchetype({ ...FLIGHT, steps }), { axis: "steps", feasible: { kind: "range", minimum: 2, maximum: 20, unit: "" } });
});
