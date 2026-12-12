import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { foldRootSearch } from "./foldRootSearch";
import type { IFoldedRootSearch } from "./IFoldedRootSearch";

describe("foldRootSearch", () => {
  test("threads the carried value through every reading in order", () => {
    const seen: number[] = [];
    const folded: IFoldedRootSearch<number[]> = foldRootSearch<number[]>(
      (x: number, carried: number[]): readonly [number, number[]] => {
        seen.push(x);
        return [x * x * x - 8, [...carried, x]];
      },
      [],
      0,
      5,
      1e-12,
      64,
    );
    assert.deepEqual(folded.carried, seen);
    assert.deepEqual(seen.slice(0, 2), [0, 5]);
    assert.ok(folded.search.success && typeof folded.search.value === "number" && Math.abs(folded.search.value - 2) <= 1e-12);
  });

  test("halves the end kept twice, so a convex function cannot stall on one side", () => {
    // Plain false position on x^10 - 0.5 over [0, 1] keeps the right end for
    // hundreds of steps; the Illinois rule converges in a few dozen.
    const root: number = 0.5 ** 0.1;
    const folded: IFoldedRootSearch<null> = foldRootSearch<null>(
      (x: number): readonly [number, null] => [x ** 10 - 0.5, null],
      null,
      0,
      1,
      1e-12,
      60,
    );
    assert.ok(folded.search.success && typeof folded.search.value === "number" && Math.abs(folded.search.value - root) <= 1e-12);
  });

  test("returns the carried value of a refused end and throws on one sign", () => {
    const folded: IFoldedRootSearch<number> = foldRootSearch<number>(
      (x: number, carried: number): readonly [number | null, number] => [x === 1 ? null : x, carried + 1],
      0,
      -1,
      1,
      1e-9,
      8,
    );
    assert.ok(!folded.search.success);
    assert.deepEqual(folded.search.value, { type: "evaluation", at: 1 });
    assert.equal(folded.carried, 2);
    assert.throws(() => foldRootSearch<null>((x: number) => [x * x + 1, null], null, -1, 1, 1e-9, 8));
    assert.throws(() => foldRootSearch<null>((x: number) => [x, null], null, -1, 1, -1, 8));
  });
});
