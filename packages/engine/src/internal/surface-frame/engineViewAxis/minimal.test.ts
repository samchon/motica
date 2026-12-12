import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieLoftSectionFrame, IAutoMovieViewAxis } from "@automovie/interface";


import { minimal } from "./minimal";

const near = (actual: readonly number[], expected: readonly number[]): boolean =>
  actual.every((value: number, index: number): boolean => Math.abs(value - expected[index]!) < 1e-12);

void test("carries the chart axis unturned along a straight axis", (): void => {
  const frame: IAutoMovieLoftSectionFrame = minimal(
    [
      { station: 0, point: [0, 0, 0] },
      { station: 1, point: [0, 1, 0] },
      { station: 2, point: [0, 2, 0] },
    ],
    [1, 0.5, 0],
    0.25,
  ).at(1.5);
  assert.ok(near(frame.origin, [0, 1.5, 0]));
  assert.ok(near(frame.u, [1, 0, 0]));
  assert.ok(near(frame.v, [0, 0, 1]));
});

/**
 * A step longer than the spline must still finish at the last knot.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Compare both straight tails with their endpoints on a nonplanar spline.
 * @evidence contracts/development/testing.md#behavioral-verification The public frame reader receives stations on and beyond each end knot.
 * @evidence contracts/development/testing.md#independent-expectations A straight extension has zero curvature. Its transported axes must stay fixed to roundoff while its origin changes.
 */
void test("a fractional last step fixes the frame on the straight extension", (): void => {
  const axis: IAutoMovieViewAxis.IAxis = minimal(
    [
      { station: 1, point: [0, 0, 0] },
      { station: 2, point: [1, 1, 0] },
      { station: 3, point: [0, 2, 1] },
      { station: 4, point: [-1, 2, 2] },
    ],
    [1, 0, 0],
    5,
  );
  for (const [end, outside] of [[1, -100], [4, 100]] as const) {
    const edge: IAutoMovieLoftSectionFrame = axis.at(end);
    const beyond: IAutoMovieLoftSectionFrame = axis.at(outside);
    assert.ok(near(beyond.u, edge.u));
    assert.ok(near(beyond.v, edge.v));
    assert.ok(!near(beyond.origin, edge.origin));
  }
});

void test("keeps every plane square to the curve's tangent", (): void => {
  const axis = minimal(
    [
      { station: 0, point: [0, 0, 0] },
      { station: 1, point: [1, 1, 0] },
      { station: 2, point: [0, 2, 1] },
    ],
    [1, 0, 0],
    0.1,
  );
  const frame: IAutoMovieLoftSectionFrame = axis.at(1.3);
  // A central difference of the origin is the tangent to O(h^2).
  const h: number = 1e-5;
  const ahead: IAutoMovieLoftSectionFrame = axis.at(1.3 + h);
  const behind: IAutoMovieLoftSectionFrame = axis.at(1.3 - h);
  const tangent: number[] = ahead.origin.map((value: number, index: number): number => (value - behind.origin[index]!) / (2 * h));
  const dot = (a: readonly number[], b: readonly number[]): number => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
  assert.ok(Math.abs(dot(frame.u, tangent)) < 1e-8);
  assert.ok(Math.abs(dot(frame.v, tangent)) < 1e-8);
  assert.ok(Math.abs(dot(frame.u, frame.u) - 1) < 1e-12);
});

void test("differentiates its own frame in station", (): void => {
  const axis = minimal(
    [
      { station: 0, point: [0, 0, 0] },
      { station: 1, point: [1, 1, 0] },
      { station: 2, point: [0, 2, 1] },
      { station: 3, point: [-1, 2, 2] },
    ],
    [1, 0, 0],
    0.001,
  );
  // Central differences of the frame read the first two derivatives to O(h^2); the double reflection adds O(step^4).
  const h: number = 1e-3;
  for (const station of [0.4, 1.3, 2.6]) {
    const jet = axis.jet!(station)!;
    const ahead: IAutoMovieLoftSectionFrame = axis.at(station + h);
    const here: IAutoMovieLoftSectionFrame = axis.at(station);
    const behind: IAutoMovieLoftSectionFrame = axis.at(station - h);
    for (const key of ["origin", "u", "v"] as const) {
      const first: number[] = here[key].map((_: number, i: number): number => (ahead[key][i]! - behind[key][i]!) / (2 * h));
      const second: number[] = here[key].map((value: number, i: number): number => (ahead[key][i]! - 2 * value + behind[key][i]!) / (h * h));
      first.forEach((value: number, i: number): void => assert.ok(Math.abs(value - jet.first[key][i]!) < 1e-5, `${key}' at ${station}`));
      second.forEach((value: number, i: number): void => assert.ok(Math.abs(value - jet.second[key][i]!) < 1e-3, `${key}'' at ${station}`));
    }
  }
});

void test("reads a station's frame alike whatever stations were read before, continuous across each step and as a finer march would", (): void => {
  const knots: IAutoMovieViewAxis.IAxisKnot[] = [
    { station: 0, point: [0, 0, 0] },
    { station: 1, point: [1, 1, 0] },
    { station: 2, point: [0, 2, 1] },
    { station: 3, point: [-1, 2, 2] },
  ];
  const fresh = (station: number): IAutoMovieLoftSectionFrame => minimal(knots, [1, 0, 0], 0.1).at(station);
  const axis: IAutoMovieViewAxis.IAxis = minimal(knots, [1, 0, 0], 0.1);
  const fine: IAutoMovieViewAxis.IAxis = minimal(knots, [1, 0, 0], 0.001);
  // Far stations first, both sides of the first knot, so the nearer ones read steps already carried.
  for (const station of [3.5, -0.45, 2.75, 0.05, 1.3]) {
    const frame: IAutoMovieLoftSectionFrame = axis.at(station);
    const alone: IAutoMovieLoftSectionFrame = fresh(station);
    for (const key of ["origin", "u", "v"] as const) assert.deepEqual(frame[key], alone[key], `${key} at ${station}`);
    // The double reflection's error falls as the step's fourth power.
    const finer: IAutoMovieLoftSectionFrame = fine.at(station);
    for (const key of ["u", "v"] as const)
      frame[key].forEach((value: number, i: number): void => assert.ok(Math.abs(value - finer[key][i]!) < 1e-6, `${key} at ${station} against a finer march`));
  }
  // Either side of a whole step the frame moves by its derivative alone.
  const h: number = 1e-9;
  for (const station of [0.1 * 7, 0.1 * 23, -0.1 * 3]) {
    const before: IAutoMovieLoftSectionFrame = axis.at(station - h);
    const after: IAutoMovieLoftSectionFrame = axis.at(station + h);
    for (const key of ["u", "v"] as const)
      before[key].forEach((value: number, i: number): void => assert.ok(Math.abs(value - after[key][i]!) < 1e-7, `${key} at ${station}`));
  }
});
