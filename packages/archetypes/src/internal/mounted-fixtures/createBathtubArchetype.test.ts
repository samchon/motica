import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { createBathtubArchetype } from "./createBathtubArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A 60 by 30 in alcove bath with a 14 in rim.
const INCH: number = 0.0254;

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)}, ${JSON.stringify(expected)} expected`,
  );
}

test("draws the alcove bath's 60 in length, 30 to 30.25 in width and 14 in rim", (): void => {
  const bath = requireArchetypeFixture(createBathtubArchetype({}, 3));
  for (const [dimension, inches] of [
    [bath.dimensions.length, 60],
    [bath.dimensions.rim, 14],
  ] satisfies [number | undefined, number][])
    assert.ok(dimension !== undefined && Math.abs(dimension - inches * INCH) <= 1e-12, `${dimension}`);
  const width: number | undefined = bath.dimensions.width;
  assert.ok(width !== undefined && width >= 30 * INCH - 1e-12 && width <= 30.25 * INCH + 1e-12, `${width}`);
});

test("offers the front rim and its step-over edge along the whole length at the rim's height", (): void => {
  const bath = requireArchetypeFixture(createBathtubArchetype({}, 3));
  const width: number = bath.dimensions.width ?? Number.NaN;
  for (const id of ["rim", "edge"] satisfies ("rim" | "edge")[]) {
    const ledge = bath.affordance(id);
    assert.deepEqual([ledge.kind, ledge.length], ["ledge", 60 * INCH], id);
    near(ledge.frame.translation, { x: 0, y: 14 * INCH, z: width });
  }
});

test("seats a bather on the well floor below the rim, the back against the -X end wall", (): void => {
  const bath = requireArchetypeFixture(createBathtubArchetype({}, 3));
  const bottom = bath.affordance("bottom");
  const seat = bath.affordance("seat");
  assert.equal(bottom.kind, "surface");
  assert.equal(seat.kind, "seat");
  near(seat.frame.translation, bottom.frame.translation);
  assert.ok(seat.frame.translation.y < 14 * INCH);
  assert.ok(Math.abs((seat.back ?? 0) - (14 * INCH - seat.frame.translation.y)) <= 1e-12);
  assert.ok(bath.affordance("backrest").frame.translation.x < 0);
});
