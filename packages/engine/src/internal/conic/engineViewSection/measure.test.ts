import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieQuarters, IAutoMovieViewSection } from "@automovie/interface";

import { bare } from "./bare";
import { measure } from "./measure";

const E: number = Math.SQRT2 - 1;
const box: IAutoMovieViewSection.IBox = { extents: [3, 2, 3, 2] };
const shoulders: IAutoMovieQuarters<number> = [E, E, E, E];

// The ellipse perimeter by the Gauss-Kummer series pi (a + b) sum binom(1/2, n)^2 h^n.
function perimeter(a: number, b: number): number {
  const h: number = ((a - b) / (a + b)) ** 2;
  let coefficient: number = 1;
  let sum: number = 1;
  for (let n: number = 1; n < 60; n++) {
    coefficient *= (0.5 - (n - 1)) / n;
    sum += coefficient * coefficient * h ** n;
  }
  return Math.PI * (a + b) * sum;
}

test("measures the ellipse at the fine target with the refinement difference", (): void => {
  const measured = measure(bare(box, shoulders));
  assert.equal(measured.success, true);
  assert.ok(Math.abs(measured.value.lengthMm - perimeter(3, 2)) < 1e-7);
  assert.ok(measured.value.differenceMm >= 0 && measured.value.differenceMm < 1e-7);
});

test("reports the metric for a source without a length", (): void => {
  const measured = measure(bare(box, [0, E, E, E]));
  assert.equal(measured.success, false);
  assert.equal(measured.value, null);
  assert.deepEqual(measured.errors[0]?.value, { x: 1, z: 1 });
});
