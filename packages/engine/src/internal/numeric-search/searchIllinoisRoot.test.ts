import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRootSearch } from "@automovie/interface";

import { foldRootSearch } from "./bracketedSearch/foldRootSearch";
import { searchIllinoisRoot } from "./searchIllinoisRoot";

function square(x: number): number {
  return x * x - 2;
}

describe("searchIllinoisRoot", () => {
  test("halves the end kept on the step after a swap, as Dowell and Jarratt's Illinois rule does", () => {
    // foldRootSearch keeps the same ends and halves the end kept twice in a
    // row. With the residual stop at an exact zero and the width stop below
    // any reachable bracket, both read the same arguments step for step.
    const cases: Array<[string, (x: number) => number, number, number]> = [
      ["x^3 - 0.3", (x: number): number => x ** 3 - 0.3, 0, 1],
      ["e^(5x) - 2", (x: number): number => Math.exp(5 * x) - 2, 0, 1],
      ["tanh(8(x - 0.8))", (x: number): number => Math.tanh(8 * (x - 0.8)), 0, 1],
    ];
    const steps: number = 6;
    for (const [name, f, a, b] of cases) {
      const searched: number[] = [];
      searchIllinoisRoot(
        (x: number): number => {
          searched.push(x);
          return f(x);
        },
        a,
        b,
        0,
        steps,
      );
      const folded: number[] = [];
      foldRootSearch<null>(
        (x: number): readonly [number, null] => {
          folded.push(x);
          return [f(x), null];
        },
        null,
        a,
        b,
        Number.MIN_VALUE,
        steps,
      );
      assert.deepStrictEqual(searched, folded, name);
    }
  });

  test("finds sqrt 2 from either bracket order and e^x - 2's root past stagnation", () => {
    for (const [a, b] of [
      [0, 2],
      [2, 0],
    ] satisfies [number, number][]) {
      const found: IAutoMovieRootSearch = searchIllinoisRoot(square, a, b, 1e-14, 100);
      assert.ok(
        found.success && typeof found.value === "number" && Math.abs(found.value - Math.SQRT2) <= 1e-12,
        `[${a}, ${b}]`,
      );
    }
    const steep = (x: number): number => Math.exp(x) - 2;
    const found: IAutoMovieRootSearch = searchIllinoisRoot(steep, 0, 5, 1e-12, 20);
    assert.ok(
      found.success && typeof found.value === "number" &&
        Math.abs(steep(found.value)) <= 1e-12 &&
        Math.abs(found.value - Math.LN2) <= 1e-12,
      "stagnation",
    );
  });

  test("returns a zero end itself and the first chord after no step", () => {
    assert.deepStrictEqual(
      [
        searchIllinoisRoot((x: number): number => x - 1, 1, 3, 1e-12, 10),
        searchIllinoisRoot((x: number): number => x - 3, 1, 3, 1e-12, 10),
        searchIllinoisRoot(square, 0, 2, 1e-12, 0),
      ],
      [
        { success: true, value: 1 },
        { success: true, value: 3 },
        { success: true, value: 0 },
      ],
    );
  });

  test("refuses same-sign ends and stops at the first unread argument", () => {
    const asked: number[] = [];
    const refused: IAutoMovieRootSearch[] = [
        searchIllinoisRoot(
          (x: number): number | null => (x === 2 ? null : square(x)),
          0,
          2,
          1e-12,
          10,
        ),
        searchIllinoisRoot(
          (x: number): number | null => {
            asked.push(x);
            return x === 0 || x === 2 ? square(x) : null;
          },
          0,
          2,
          1e-12,
          10,
        ),
        searchIllinoisRoot((x: number): number => x * x + 1, -1, 1, 1e-12, 10),
    ];
    assert.deepStrictEqual(
      refused.map((result) => {
        assert.ok(!result.success);
        assert.equal(result.errors.length, 1);
        return result.value;
      }),
      [
        { type: "evaluation", at: 2 },
        { type: "evaluation", at: 1 },
        { type: "bracket" },
      ],
    );
    // The first chord of x^2 - 2 over [0, 2] is (0 * 2 - 2 * -2) / (2 + 2) = 1.
    assert.deepStrictEqual(asked, [0, 2, 1]);
  });
});
