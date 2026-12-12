import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieJointAxes, IAutoMovieQuaternion } from "@automovie/interface";

import { prepareAdmitArticulatedRotation } from "./prepareAdmitArticulatedRotation";

// The twist axis is +z.
const AXES: IAutoMovieJointAxes = { flexion: { x: 1, y: 0, z: 0 }, abduction: { x: 0, y: 1, z: 0 }, twist: { x: 0, y: 0, z: 1 } };
const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const REST = { flexion: null, abduction: null, twist: null };

function turn(axis: "x" | "z", degrees: number): IAutoMovieQuaternion {
  const half: number = (degrees * Math.PI) / 360;
  return axis === "x" ? { x: Math.sin(half), y: 0, z: 0, w: Math.cos(half) } : { x: 0, y: 0, z: Math.sin(half), w: Math.cos(half) };
}

/**
 * A refusal naming `ball.<quantity>`, its value within rounding of `degrees`
 * and the declared interval `[min, max]`.
 */
function violates(quantity: string, degrees: number, min: number, max: number): (error: unknown) => boolean {
  return (error: unknown): boolean => {
    if (!(error instanceof RangeError)) return false;
    const found: RegExpExecArray | null = new RegExp(
      `^Articulated ball\\.${quantity} (\\S+) violates its declared range \\[${min}, ${max}\\]$`,
    ).exec(error.message);
    return found !== null && Math.abs(Number(found[1]) - degrees) < 1e-9;
  };
}

describe("prepareAdmitArticulatedRotation", () => {
  test("admits anything under a free limit", () => {
    prepareAdmitArticulatedRotation("ball", { type: "free" }, AXES)({ flexion: 400, abduction: null, twist: null }, turn("x", 170));
  });

  test("checks each clinical angle against its range and a null range as locked at zero", () => {
    const admit = prepareAdmitArticulatedRotation(
      "ball",
      { type: "clinical", constraint: { flexion: { min: 0, max: 90 }, abduction: null, twist: { min: -20, max: 20 } } },
      AXES,
    );
    admit({ flexion: 45, abduction: 0, twist: -20 }, IDENTITY);
    admit(REST, IDENTITY);
    assert.throws(() => admit({ flexion: 91, abduction: null, twist: null }, IDENTITY), violates("flexion", 91, 0, 90));
    // The null abduction box declares the immobile [0, 0].
    assert.throws(() => admit({ flexion: 0, abduction: 1, twist: null }, IDENTITY), violates("abduction", 1, 0, 0));
    assert.throws(() => admit({ flexion: 0, abduction: null, twist: 21 }, IDENTITY), violates("twist", 21, -20, 20));
  });

  test("caps the clinical swing of flexion and abduction together", () => {
    const admit = prepareAdmitArticulatedRotation(
      "ball",
      { type: "clinical", constraint: { flexion: { min: -90, max: 90 }, abduction: { min: -90, max: 90 }, twist: null, swingDeg: 60 } },
      AXES,
    );
    // (40, 40) swings 2 acos(cos^2 20) = 55.9 degrees; (50, 50) swings 2 acos(cos^2 25) = 69.5.
    admit({ flexion: 40, abduction: 40, twist: null }, IDENTITY);
    const capped: number = (2 * Math.acos(Math.cos((25 * Math.PI) / 180) ** 2) * 180) / Math.PI;
    assert.throws(() => admit({ flexion: 50, abduction: 50, twist: null }, IDENTITY), violates("swing", capped, 0, 60));
  });

  test("reads a cone limit from the turn's swing and twist", () => {
    const admit = prepareAdmitArticulatedRotation("ball", { type: "cone", swing: 30, twist: { min: -10, max: 10 } }, AXES);
    admit(REST, turn("x", 29));
    admit(REST, turn("z", 9));
    assert.throws(() => admit(REST, turn("x", 31)), violates("swing", 31, 0, 30));
    assert.throws(() => admit(REST, turn("z", -11)), violates("twist", -11, -10, 10));
  });

  test("admits the exact bounds and rejects a small authored excess", () => {
    const clinical = prepareAdmitArticulatedRotation(
      "ball",
      { type: "clinical", constraint: { flexion: { min: -40, max: 60 }, abduction: null, twist: null, swingDeg: 70 } },
      AXES,
    );
    clinical({ flexion: -40, abduction: 0, twist: 0 }, IDENTITY);
    clinical({ flexion: 60, abduction: null, twist: null }, IDENTITY);
    assert.throws(() => clinical({ flexion: -40.001, abduction: null, twist: null }, IDENTITY), violates("flexion", -40.001, -40, 60));
    assert.throws(() => clinical({ flexion: 0, abduction: 0.001, twist: null }, IDENTITY), violates("abduction", 0.001, 0, 0));
    const cone = prepareAdmitArticulatedRotation("ball", { type: "cone", swing: 30, twist: { min: -10, max: 10 } }, AXES);
    cone(REST, turn("x", 30));
    cone(REST, turn("z", -10));
    assert.throws(() => cone(REST, turn("x", 30.001)), violates("swing", 30.001, 0, 30));
    assert.throws(() => cone(REST, turn("z", 10.001)), violates("twist", 10.001, -10, 10));
  });

  test("reads a swing-twist limit's reach, a half turn when absent", () => {
    const reached = prepareAdmitArticulatedRotation("ball", { type: "swing-twist", limit: { twist: { min: -10, max: 10 }, reach: 30 } }, AXES);
    assert.throws(() => reached(REST, turn("x", 31)), violates("swing", 31, 0, 30));
    prepareAdmitArticulatedRotation("ball", { type: "swing-twist", limit: { twist: { min: -10, max: 10 } } }, AXES)(REST, turn("x", 170));
  });
});
