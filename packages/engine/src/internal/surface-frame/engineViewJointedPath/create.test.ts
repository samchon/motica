import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieLoftSectionFrame, IAutoMovieViewAxis, IAutoMovieViewAxisJet, IAutoMovieViewJointedPath, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";


import { create } from "./create";
import { prepare } from "./prepare";

const near = (actual: readonly number[], expected: readonly number[], tolerance: number = 1e-12): boolean =>
  actual.every((value: number, index: number): boolean => Math.abs(value - expected[index]!) < tolerance);

void test("runs a turnless path straight from its first origin", (): void => {
  const axis: IAutoMovieViewAxis.IAxis = create([1, 0, 0], [0, 1, 0], [0, 0, 1], []);
  assert.deepEqual(axis.at(2), { origin: [1, 2, 0], u: [0, 0, 1], v: [-1, 0, 0] });
  const jet: IAutoMovieViewAxisJet.IJet | null = axis.jet!(2);
  assert.deepEqual(jet!.first.origin, [0, 1, 0]);
  assert.deepEqual(jet!.first.u, [0, 0, 0]);
});

void test("turns the tangent onto the next segment and ends at the last centre", (): void => {
  const path: IAutoMovieResult<IAutoMovieViewJointedPath.IPath, IAutoMovieGeometryError, null> = prepare(
    [
      [0, 0, 0],
      [10, 0, 0],
      [10, 10, 0],
    ],
    [1],
  );
  assert.ok(path.success);
  const turn: IAutoMovieViewJointedPath.ITurn = path.value.turns[0]!;
  const axis: IAutoMovieViewAxis.IAxis = create([0, 0, 0], path.value.directions[0]!, [0, 0, 1], path.value.turns);
  const end: number = turn.start + 2 * turn.half + 10 - turn.setback;
  const frame: IAutoMovieLoftSectionFrame = axis.at(end);
  assert.ok(near(frame.origin, [10, 10, 0], 1e-9));
  assert.ok(near(frame.u, [0, 0, 1]));
  assert.ok(near(frame.v, [-1, 0, 0]));
  assert.ok(near(axis.jet!(end)!.first.origin, [0, 1, 0]));
});

void test("rotates the chart at the turn's middle at its peak angular rate", (): void => {
  const path: IAutoMovieResult<IAutoMovieViewJointedPath.IPath, IAutoMovieGeometryError, null> = prepare(
    [
      [0, 0, 0],
      [10, 0, 0],
      [10, 10, 0],
    ],
    [1],
  );
  assert.ok(path.success);
  const turn: IAutoMovieViewJointedPath.ITurn = path.value.turns[0]!;
  const axis: IAutoMovieViewAxis.IAxis = create([0, 0, 0], [1, 0, 0], [0, 0, 1], path.value.turns);
  // Halfway through, the tangent has turned by half the angle; the quintic
  // smoothstep's rate there is 30/16 of the angle over the turn length.
  const jet: IAutoMovieViewAxisJet.IJet | null = axis.jet!(turn.start + turn.half);
  const rate: number = (turn.angle * 30) / 16 / (2 * turn.half);
  assert.ok(near(jet!.first.origin, [Math.SQRT1_2, Math.SQRT1_2, 0]));
  assert.ok(near(jet!.second.origin, [-rate * Math.SQRT1_2, rate * Math.SQRT1_2, 0]));
});
