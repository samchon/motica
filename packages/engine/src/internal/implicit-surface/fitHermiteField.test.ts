import assert from "node:assert/strict";
import { describe, it } from "vitest";

import type { IHermiteField } from "./IHermiteField";
import { evaluateHermiteField } from "./evaluateHermiteField";
import { fitHermiteField } from "./fitHermiteField";

describe("fitHermiteField", (): void => {
  // Fibonacci points on a sphere of radius 0.05 m, normals outward.
  const radius: number = 0.05;
  const count: number = 40;
  const centres: number[] = [];
  const normals: number[] = [];
  for (let k: number = 0; k < count; ++k) {
    const y: number = 1 - (2 * (k + 0.5)) / count;
    const ring: number = Math.sqrt(1 - y * y);
    const angle: number = k * Math.PI * (3 - Math.sqrt(5));
    const n: number[] = [ring * Math.cos(angle), y, ring * Math.sin(angle)];
    normals.push(...n);
    centres.push(...n.map((value: number): number => value * radius));
  }
  const field: IHermiteField = fitHermiteField(centres, normals)!;
  const gradient: Float64Array = new Float64Array(3);

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Every sample on the sphere constrains both value and gradient.
   * @evidence contracts/development/testing.md#behavioral-verification Evaluate the fitted field at all forty input centres.
   * @evidence contracts/development/testing.md#independent-expectations The surface has zero distance and radial unit normals. A picometre in value and ten parts per billion in gradient allow for roundoff in the dense solve.
   */
  it("interpolates zero and the normal at every centre", (): void => {
    for (let k: number = 0; k < count; ++k) {
      const value: number = evaluateHermiteField(
        field,
        centres[3 * k]!,
        centres[3 * k + 1]!,
        centres[3 * k + 2]!,
        gradient,
      );
      assert.ok(Math.abs(value) < 1e-12, `value ${value}`);
      for (let axis: number = 0; axis < 3; ++axis)
        assert.ok(Math.abs(gradient[axis]! - normals[3 * k + axis]!) < 1e-8);
    }
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation The sign separates the interior and exterior of a closed sphere.
   * @evidence contracts/development/testing.md#behavioral-verification Sample the fitted field at the origin and twice the radius.
   * @evidence contracts/development/testing.md#independent-expectations Outward normals make the centre negative and the exterior point positive.
   */
  it("is negative inside and positive outside", (): void => {
    assert.ok(evaluateHermiteField(field, 0, 0, 0, gradient) < 0);
    assert.ok(evaluateHermiteField(field, 0, 2 * radius, 0, gradient) > 0);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Test all three gradient components inside and outside the sphere.
   * @evidence contracts/development/testing.md#behavioral-verification Evaluate each point and offsets one micrometre to either side along each axis.
   * @evidence contracts/development/testing.md#independent-expectations Central differences use field values alone. The step is one fifty-thousandth of the radius, so a one-part-per-million allowance covers its quadratic error and cancellation.
   */
  it("matches its gradient by central differences", (): void => {
    const step: number = 1e-6;
    for (const point of [
      [0.01, 0.02, -0.03],
      [0.06, -0.01, 0.02],
    ]) {
      evaluateHermiteField(field, point[0]!, point[1]!, point[2]!, gradient);
      const analytic: number[] = Array.from(gradient);
      for (let axis: number = 0; axis < 3; ++axis) {
        const ahead: number[] = point.slice();
        const behind: number[] = point.slice();
        ahead[axis] = ahead[axis]! + step;
        behind[axis] = behind[axis]! - step;
        const numeric: number =
          (evaluateHermiteField(field, ahead[0]!, ahead[1]!, ahead[2]!, gradient) -
            evaluateHermiteField(field, behind[0]!, behind[1]!, behind[2]!, gradient)) /
          (2 * step);
        assert.ok(Math.abs(numeric - analytic[axis]!) < 1e-6, `${numeric} ${analytic[axis]}`);
      }
    }
  });
});
