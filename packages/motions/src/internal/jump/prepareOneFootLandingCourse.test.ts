import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IOneFootRootCourse } from "./IOneFootRootCourse";
import { prepareOneFootLandingCourse } from "./prepareOneFootLandingCourse";

const ROOT: IAutoMovieVector3 = { x: 1, y: 1, z: 2 };
const INCOMING: IAutoMovieVector3 = { x: 0, y: -2, z: 1 };
// A depth of 0.3 m at 2 m/s down: the cubic takes 3 · 0.3 / 2 = 0.45 s.
const DEPTH: number = 0.3;
const START: number = 1;
const BOTTOM: number = START + 0.45;

function close(a: IAutoMovieVector3, b: IAutoMovieVector3, tolerance: number): void {
  assert.ok(Math.abs(a.x - b.x) <= tolerance, `x ${a.x} vs ${b.x}`);
  assert.ok(Math.abs(a.y - b.y) <= tolerance, `y ${a.y} vs ${b.y}`);
  assert.ok(Math.abs(a.z - b.z) <= tolerance, `z ${a.z} vs ${b.z}`);
}

test("absorbs along the incoming tangent and enters at the incoming velocity", (): void => {
  const course: IOneFootRootCourse = requireMotionValue(
    prepareOneFootLandingCourse(ROOT, INCOMING, START, 2, DEPTH, (r: number): number => r),
  );
  assert.ok(Math.abs(course.bottom - BOTTOM) <= 1e-15);
  close(course.position(START), ROOT, 0);
  // Halfway through the cubic, 1 − (1/2)³ = 7/8 of the 0.15 m forward travel.
  close(course.position(START + 0.225), { x: 1, y: 1 - 0.3 * 0.875, z: 2 + 0.15 * 0.875 }, 1e-12);
  // The cubic's first derivative at entry is 3 · travel / seconds = incoming.
  const h: number = 1e-6;
  const a: IAutoMovieVector3 = course.position(START);
  const b: IAutoMovieVector3 = course.position(START + h);
  close({ x: (b.x - a.x) / h, y: (b.y - a.y) / h, z: (b.z - a.z) / h }, INCOMING, 1e-5);
  assert.equal(course.rock(START + 0.1), 0);
});

test("rises from the lowest point by the release share", (): void => {
  const course: IOneFootRootCourse = requireMotionValue(
    prepareOneFootLandingCourse(ROOT, INCOMING, START, 2, DEPTH, (r: number): number => r * r),
  );
  const rise: number = 2 - BOTTOM;
  close(course.position(BOTTOM), { x: 1, y: 0.7, z: 2.15 }, 1e-12);
  close(course.position(BOTTOM + rise / 2), { x: 1, y: 0.7 + DEPTH / 4, z: 2.15 }, 1e-12);
});

test("refuses an end no later than the bottom of the absorption", (): void => {
  const result: IAutoMovieResult<IOneFootRootCourse, IAutoMovieMotionError, null> =
    prepareOneFootLandingCourse(ROOT, INCOMING, START, BOTTOM, DEPTH, (r: number): number => r);
  const finding: IAutoMovieMotionError = readMotionFinding(result);
  assert.equal(result.value, null);
  assert.equal(finding.axis, "end");
  assert.equal(finding.value, BOTTOM);
  assert.deepEqual(finding.feasible, {
    kind: "range",
    minimum: BOTTOM,
    maximum: null,
    unit: "s",
    open: "minimum",
  });
  assert.equal(
    prepareOneFootLandingCourse(ROOT, INCOMING, START, BOTTOM + 1e-6, DEPTH, (r: number): number => r).success,
    true,
  );
});
