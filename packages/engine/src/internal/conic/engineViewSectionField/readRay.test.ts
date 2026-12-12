import assert from "node:assert/strict";
import { test } from "vitest";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieViewSectionField } from "@automovie/interface";

import { read as conicRead } from "../engineViewConic/read";
import { NUMBER } from "../engineConicFieldJet/NUMBER";
import { curvatures } from "../engineConicPreparation/curvatures";
import { create } from "../engineViewConic/create";
import { value } from "../engineViewConic/value";
import { prepare } from "../engineViewSectionField/prepare";
import { readRay } from "./readRay";

const extents: number[] = [3, 2, 4, 1];
const shoulders: number[] = [0.2, 0.4, 0.6, 0.3];
// The first extent moves with the station: [value, d/ds, d2/ds2].
function prepared(): IAutoMovieViewSectionField.IPrepared {
  const made = prepare(
    [[3, 1, 0], [2, 0, 0], [4, 0, 0], [1, 0, 0]],
    shoulders.map((r: number): [number, number, number] => [r, 0, 0]),
  );
  if (!made.success) throw new Error(made.errors[0]?.reason);
  return made.value;
}
// The numeric section radius with the first extent at 3 + s.
function R(s: number, phi: number): number {
  const local: number[] = [3 + s, ...extents.slice(1)];
  return requireGeometryValue(value(create(local, shoulders, curvatures(NUMBER, local, shoulders)), phi));
}
// Central differences of R over station and phase.
function differences(phi: number): number[] {
  const h: number = 1e-3;
  return [
    R(0, phi),
    (R(h, phi) - R(-h, phi)) / (2 * h),
    (R(0, phi + h) - R(0, phi - h)) / (2 * h),
    (R(h, phi) - 2 * R(0, phi) + R(-h, phi)) / (h * h),
    (R(h, phi + h) - R(h, phi - h) - R(-h, phi + h) + R(-h, phi - h)) / (4 * h * h),
    (R(0, phi + h) - 2 * R(0, phi) + R(0, phi - h)) / (h * h),
  ];
}

test("reads the radial 2-jet of a ray from the same geometry", (): void => {
  const field = prepared();
  for (const phi of [0.7, 3.9]) {
    const reading = readRay(field, conicRead(field.geometry, phi)!);
    if (!reading.success) return assert.fail(reading.errors[0]?.reason);
    const expected: number[] = differences(phi);
    for (let i: number = 0; i < 6; i++)
      assert.ok(Math.abs(reading.value[i]! - expected[i]!) < 1e-5 * (1 + Math.abs(expected[i]!)), `${phi} [${i}]`);
  }
});

test("refuses a preparation whose numeric copy differs from its source", (): void => {
  const field = prepared();
  const ray = conicRead(field.geometry, 0.7)!;
  const geometry = { ...field.geometry, failure: "refused" };
  const refused = readRay({ ...field, geometry }, ray);
  assert.equal(refused.success, false);
  assert.equal(refused.value, null);
  assert.equal(refused.errors[0]?.path, "$input.prepared");
  assert.equal(refused.errors[0]?.reason, "refused");
});
