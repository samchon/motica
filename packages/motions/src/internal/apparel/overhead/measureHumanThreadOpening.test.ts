import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type { IAutoMovieMotionHumanReach, IAutoMovieVector3 } from "@automovie/interface";

import { measureHumanThreadOpening } from "./measureHumanThreadOpening";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

type IAutoMovieReachOpening = IAutoMovieMotionHumanReach.IThreadOpening;

/** A 0.2 m by 0.12 m rectangle about the origin, counter-clockwise seen from +Z. */
const rectangle: readonly IAutoMovieVector3[] = [
  { x: -0.1, y: -0.06, z: 0 },
  { x: 0.1, y: -0.06, z: 0 },
  { x: 0.1, y: 0.06, z: 0 },
  { x: -0.1, y: 0.06, z: 0 },
];

/** Assert two vectors within 1e-12 m. */
function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) < 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

/** Read the measured value of a declined opening. */
function refused(rim: readonly IAutoMovieVector3[]): unknown {
  const measured = measureHumanThreadOpening(rim);
  const finding = readMotionFinding(measured);
  assert.equal(measured.value, null);
  assert.equal(finding.kind, "affordance");
  assert.equal(finding.axis, "opening");
  return finding.value;
}

test("reads the centre, the winding's normal and the nearest edge's clearance of a planar rim", () => {
  const cases: [readonly IAutoMovieVector3[], IAutoMovieReachOpening][] = [
    [rectangle, { centre: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 1 }, clearance: 0.06 }],
    // Subdividing an edge moves neither the opening nor its clearance.
    [
      [rectangle[0]!, { x: -0.02, y: -0.06, z: 0 }, ...rectangle.slice(1)],
      { centre: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 1 }, clearance: 0.06 },
    ],
    // The reversed winding faces the other way.
    [[...rectangle].reverse(), { centre: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 0, z: -1 }, clearance: 0.06 }],
    // Moved to (2, 3, 4) and stood in the plane y = 3.
    [
      rectangle.map(({ x, y }: IAutoMovieVector3): IAutoMovieVector3 => ({ x: 2 + x, y: 3, z: 4 - y / 2.4 })),
      { centre: { x: 2, y: 3, z: 4 }, normal: { x: 0, y: 1, z: 0 }, clearance: 0.025 },
    ],
  ];
  for (const [rim, expected] of cases) {
    const opening = requireMotionValue(measureHumanThreadOpening(rim));
    near(opening.centre, expected.centre);
    near(opening.normal, expected.normal);
    assert.ok(Math.abs(opening.clearance - expected.clearance) < 1e-12);
  }
});

test("refuses a rim that is too short, encloses nothing or leaves its plane, naming the measure", () => {
  assert.equal(refused(rectangle.slice(0, 2)), 2);
  assert.equal(refused([
        { x: 0, y: 0, z: 0 },
        { x: 0.1, y: 0, z: 0 },
        { x: 0.2, y: 0, z: 0 },
      ]), null);
  const distance = refused([{ ...rectangle[0]!, z: 0.05 }, ...rectangle.slice(1)]);
  assert.ok(
    typeof distance === "number" && distance > AutoMovieEngineFilmTolerance.REFINEMENT,
  );
});

test("refuses a collapsed first edge, a crossing rim and a centre outside the opening", () => {
  const cases: readonly (readonly IAutoMovieVector3[])[] = [
    [rectangle[0]!, ...rectangle],
    [
      { x: -0.06, y: -0.03, z: 0 },
      { x: 0.06, y: 0.03, z: 0 },
      { x: -0.06, y: 0.03, z: 0 },
      { x: 0.03, y: -0.03, z: 0 },
    ],
    // A U whose centre falls in its notch.
    [
      { x: 0, y: 0, z: 0 },
      { x: 3, y: 0, z: 0 },
      { x: 3, y: 3, z: 0 },
      { x: 2, y: 3, z: 0 },
      { x: 2, y: 1, z: 0 },
      { x: 1, y: 1, z: 0 },
      { x: 1, y: 3, z: 0 },
      { x: 0, y: 3, z: 0 },
    ],
  ];
  for (const rim of cases)
    assert.equal(refused(rim), null);
});
