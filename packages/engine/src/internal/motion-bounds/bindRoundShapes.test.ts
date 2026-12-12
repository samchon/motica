import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionTrajectoryInterval,
  IAutoMovieResolveContactEvents,
  IAutoMovieResolveContactEventsAffinePath,
  IAutoMovieResolveContactEventsPolynomialPath,
} from "@automovie/interface";

import { bindRoundShapes } from "./bindRoundShapes";
import type { IRoundShape } from "./IRoundShape";
import { prepareRoundShape } from "./prepareRoundShape";

const second = { start: 0, end: 1 };
const rotation = { x: 0, y: 0, z: 0, w: 1 };

function shape(radius: number): IRoundShape {
  const prepared = prepareRoundShape({ id: "s", kind: "sphere", material: "solid", radius, transform: { position: { x: 0, y: 0, z: 0 }, rotation } }, "a");
  assert.ok(prepared.success);
  return prepared.value;
}
function affine(x: number, speed: number = 0, y: number = 0): IAutoMovieResolveContactEventsAffinePath {
  return { type: "affine", interval: second, origin: { position: { x, y, z: 0 }, rotation }, velocity: { x: speed, y: 0, z: 0 } };
}
function hermite(...intervals: IAutoMovieMotionTrajectoryInterval[]): IAutoMovieResolveContactEventsPolynomialPath {
  return { type: "polynomial-translation", rotation, intervals };
}
function cell(start: number, end: number, from: number, to: number, entry: number, exit: number): IAutoMovieMotionTrajectoryInterval {
  return { start, end, startState: [from, 0, 0], endState: [to, 0, 0], first: [entry, 0, 0], last: [exit, 0, 0] };
}
function bind(a: IAutoMovieResolveContactEvents.IContinuousPath, b: IAutoMovieResolveContactEvents.IContinuousPath) {
  const read = bindRoundShapes(shape(0.5), shape(0.5)).preparePaths(a, b);
  assert.ok(read.success);
  return read.value;
}

describe("bindRoundShapes", () => {
  test("finds an affine crossing where the summed radii meet, with its witness", () => {
    // -5 + 10 t reaches 1 m short of x = 2 at t = 0.6; the supports meet at x = 1.5.
    const straight = bind(affine(-5, 10), affine(2)).first(second).value;
    assert.ok(straight.type === "hits");
    const hit = straight.hits[0]!;
    assert.equal(hit.contact, "crossing");
    assert.ok(Math.abs(hit.time - 0.6) <= 1e-9);
    assert.ok(Math.abs(hit.witness!.pointA.x - 1.5) <= 1e-12 && Math.abs(hit.witness!.pointB.x - 1.5) <= 1e-12);
  });

  test("finds a lateral pass at the root of its quadratic gap", () => {
    // Offset 0.99 m laterally: the centres are 1 m apart at (1 - sqrt(1 - 0.99^2)) / 100 s.
    const crossing = bind(affine(-1, 100, 0.99), affine(0)).first(second).value;
    assert.ok(crossing.type === "hits");
    assert.ok(Math.abs(crossing.time - (1 - Math.sqrt(1 - 0.99 ** 2)) / 100) <= 1e-9);
  });

  test("reads the earliest root of a cubic Hermite gap", () => {
    // The signed axial gap is (1/4 - t)(1/2 - t)(3/4 - t).
    const read = bind(hermite(cell(0, 1, 35 / 32, 29 / 32, -11 / 16, -11 / 16)), affine(0));
    const earlier = read.first(second).value;
    assert.ok(earlier.type === "hits");
    assert.deepEqual(earlier.hits[0]!.bracket, { start: 1 / 4, end: 1 / 4 });
    const later = read.first({ start: 5 / 8, end: 1 }).value;
    assert.ok(later.type === "hits" && later.time === 3 / 4);
    assert.ok(Math.abs(read.sample(3 / 8)!.upper - -3 / 512) <= 1e-12);
  });

  test("refuses a Hermite path with a gap between its cells", () => {
    const result = bindRoundShapes(shape(0.5), shape(0.5)).preparePaths(hermite(cell(0, 1, 2, 2, 0, 0), cell(2, 3, 2, 2, 0, 0)), affine(0));
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map(({ cause, path, value }) => [cause, path, value]), [
      ["path", "$input.a.intervals[1]", 2],
    ]);
  });
});
