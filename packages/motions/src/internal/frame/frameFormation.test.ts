import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieRigidTransform, IAutoMovieVector3 } from "@automovie/interface";

import { frameFormation } from "./frameFormation";

const ORIGIN: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

function near(a: IAutoMovieVector3, b: IAutoMovieVector3): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-12;
}

function facing(place: IAutoMovieRigidTransform): number {
  // The heading of the place's +Z on the floor, degrees toward +X.
  const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(place.rotation, { x: 0, y: 0, z: 1 });
  return (Math.atan2(forward.x, forward.z) * 180) / Math.PI;
}

test("frameFormation centres a line across the heading, every place facing the heading", () => {
  const places: IAutoMovieRigidTransform[] = requireMotionValue(frameFormation({ shape: "line", count: 3, spacing: 1, center: { x: 1, y: 0, z: 2 } }));
  assert.deepEqual(places.map((p) => p.position), [
    { x: 2, y: 0, z: 2 },
    { x: 1, y: 0, z: 2 },
    { x: 0, y: 0, z: 2 },
  ]);
  for (const place of places) assert.ok(Math.abs(facing(place)) < 1e-9);
});

test("frameFormation stacks a column along the heading and a grid in rows of the square root", () => {
  const column: IAutoMovieRigidTransform[] = requireMotionValue(frameFormation({ shape: "column", count: 2, spacing: 2, center: ORIGIN }));
  assert.ok(near(column[0]!.position, { x: 0, y: 0, z: 1 }));
  assert.ok(near(column[1]!.position, { x: 0, y: 0, z: -1 }));
  const grid: IAutoMovieRigidTransform[] = requireMotionValue(frameFormation({ shape: "grid", count: 5, spacing: 1, center: ORIGIN }));
  // ceil(sqrt(5)) = 3 columns, 2 rows; the fifth place starts the back row.
  assert.ok(near(grid[0]!.position, { x: 1, y: 0, z: 0.5 }));
  assert.ok(near(grid[4]!.position, { x: 0, y: 0, z: -0.5 }));
});

test("frameFormation turns the layout with the heading", () => {
  const line: IAutoMovieRigidTransform[] = requireMotionValue(frameFormation({ shape: "line", count: 2, spacing: 2, center: ORIGIN, heading: 90 }));
  assert.ok(near(line[0]!.position, { x: 0, y: 0, z: -1 }));
  assert.ok(near(line[1]!.position, { x: 0, y: 0, z: 1 }));
  for (const place of line) assert.ok(Math.abs(facing(place) - 90) < 1e-9);
});

test("frameFormation spaces a circle by arc length and faces its centre", () => {
  const circle: IAutoMovieRigidTransform[] = requireMotionValue(frameFormation({ shape: "circle", count: 4, spacing: 1, center: ORIGIN }));
  const radius: number = 2 / Math.PI;
  assert.ok(near(circle[0]!.position, { x: 0, y: 0, z: radius }));
  assert.ok(near(circle[1]!.position, { x: radius, y: 0, z: 0 }));
  assert.ok(near(circle[2]!.position, { x: 0, y: 0, z: -radius }));
  assert.ok(Math.abs(Math.abs(facing(circle[0]!)) - 180) < 1e-9);
  assert.ok(Math.abs(facing(circle[1]!) + 90) < 1e-9);
});

test("frameFormation spreads an arc's ends symmetrically and seats one place on the heading", () => {
  const arc: IAutoMovieRigidTransform[] = requireMotionValue(frameFormation({ shape: "arc", count: 3, spacing: 1, radius: 2, span: 90, center: ORIGIN, facing: "outward" }));
  const s: number = 2 * Math.sin(Math.PI / 4);
  assert.ok(near(arc[0]!.position, { x: -s, y: 0, z: s }));
  assert.ok(near(arc[1]!.position, { x: 0, y: 0, z: 2 }));
  assert.ok(near(arc[2]!.position, { x: s, y: 0, z: s }));
  assert.ok(Math.abs(facing(arc[2]!) - 45) < 1e-9);
  const single: IAutoMovieRigidTransform[] = requireMotionValue(frameFormation({ shape: "arc", count: 1, spacing: 1, radius: 1, center: ORIGIN }));
  assert.ok(near(single[0]!.position, { x: 0, y: 0, z: 1 }));
});

test("frameFormation refuses a fractional or empty count and a spacing at or below zero", (): void => {
  for (const [count, spacing, axes] of [
    [1.5, 1, ["count"]],
    [0, 1, ["count"]],
    [2, 0, ["spacing"]],
    [0, -1, ["count", "spacing"]],
  ] as const) {
    const result: ReturnType<typeof frameFormation> = frameFormation({
      shape: "line", count, spacing, center: ORIGIN,
    });
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): string => error.axis), axes);
    for (const error of result.errors) {
      assert.equal(error.kind, "parameter");
      assert.equal(error.value, error.axis === "count" ? count : spacing);
    }
  }
});
