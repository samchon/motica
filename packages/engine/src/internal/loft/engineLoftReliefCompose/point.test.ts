import type { AutoMovieVector3Tuple, IAutoMovieLoftRelief } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { point } from "./point";

const bump: IAutoMovieLoftRelief = {
  name: "bump",
  stations: { start: 10, end: 30 },
  phases: { start: 0, end: 1 },
  axis: [1, 0, 0],
  rows: 7,
  columns: 7,
  heights: Array.from({ length: 49 }, (_: unknown, index: number): number =>
    index === 24 ? 9 : 0,
  ),
};

test("adds each relief's height along its direction, in place", (): void => {
  const p: AutoMovieVector3Tuple = [1, 2, 3];
  const result: ReturnType<typeof point> = point(p, [bump, { ...bump, axis: [0, 0, 1] }], 20, 0.5);
  assert.ok(result.success);
  assert.deepEqual(p, [5, 2, 7]);
});

test("leaves the point unchanged outside every window", (): void => {
  const p: AutoMovieVector3Tuple = [1, 2, 3];
  assert.ok(point(p, [bump], 40, 0.5).success);
  assert.deepEqual(p, [1, 2, 3]);
});

test("refuses a nonzero relief at a collapsed pole", (): void => {
  const result: ReturnType<typeof point> = point([0, 0, 0], [bump], 20, 0.5, true);
  assert.ok(!result.success);
  assert.match(result.errors[0]!.reason, /deformed pole/);
});

test("a refused direction leaves the caller's original point intact", (): void => {
  const good: IAutoMovieLoftRelief = {
    name: "base",
    stations: { start: 10, end: 30 },
    phases: { start: 0, end: 1 },
    axis: [1, 0, 0],
    rows: 4,
    columns: 4,
    heights: new Array<number>(16).fill(1),
  };
  const refused: IAutoMovieLoftRelief = {
    ...good,
    name: "refused",
    bearing: { turn: new Array<number>(16).fill(0) },
  };
  const original: AutoMovieVector3Tuple = [3, 4, 5];
  const target: AutoMovieVector3Tuple = [...original];
  const result: ReturnType<typeof point> = point(target, [good, refused], 20, 0.5);
  assert.ok(!result.success);
  assert.equal(result.errors[0]?.path, "$input.relief.turn");
  assert.deepEqual(target, original);

  const accepted: ReturnType<typeof point> = point(target, [good], 20, 0.5);
  assert.ok(accepted.success);
  assert.ok(target[0] > original[0]);
  assert.equal(target[1], original[1]);
  assert.equal(target[2], original[2]);
});
