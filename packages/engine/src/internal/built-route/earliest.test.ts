import assert from "node:assert/strict";
import { test } from "vitest";

import type { IAutoMovieVector3 } from "@automovie/interface";

import type { ILaterFloor } from "./ILaterFloor";
import { earliest } from "./earliest";

function floor(surface: string, availableFrom: number, low: number, high: number): ILaterFloor {
  return {
    surface,
    availableFrom,
    holds: (point: IAutoMovieVector3): boolean => low <= point.x && point.x <= high,
  };
}

const LATER: ILaterFloor[] = [
  floor("a", 5, 0, 10),
  floor("b", 3, 0, 4),
  floor("c", 3, 0, 4),
  floor("d", 1, 20, 30),
];

void test("picks the first-opening floor holding the point, the earlier entry on a tie", (): void => {
  assert.equal(earliest(LATER, { x: 2, y: 0, z: 0 }), LATER[1]);
  assert.equal(earliest(LATER, { x: 8, y: 0, z: 0 }), LATER[0]);
});

void test("returns null when no later floor holds the point", (): void => {
  assert.equal(earliest(LATER, { x: 15, y: 0, z: 0 }), null);
});

void test("skips a membership query once a floor opening earlier already holds the point", (): void => {
  let reads: number = 0;
  const first: ILaterFloor = floor("a", 2, 0, 4);
  const late: ILaterFloor = {
    surface: "b",
    availableFrom: 3,
    holds(): boolean {
      ++reads;
      return true;
    },
  };
  assert.equal(earliest([first, late], { x: 2, y: 0, z: 0 }), first);
  assert.equal(reads, 0);
});
