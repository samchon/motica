import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { isArchetypeError } from "../seeded-parameters/isArchetypeError";
import type { AutoMovieArchetypeQuadrupedEquipment } from "../../animals/AutoMovieArchetypeQuadrupedEquipment";
import { admitQuadrupedEquipmentRod } from "./admitQuadrupedEquipmentRod";

const FROM = { x: 0, y: 0, z: 0 };
const TO = { x: 0, y: 0, z: 1 };

function at(
  x: number,
  y: number,
  z: number,
  radius: number,
): AutoMovieArchetypeQuadrupedEquipment.ISphere[] {
  return [{ id: "s", radius, centre: { x, y, z } }];
}

function refuses(error: IAutoMovieArchetypeError | null): void {
  assert.ok(isArchetypeError(error) && error.axis === "equipment.bar");
}

describe("admitQuadrupedEquipmentRod", (): void => {
  test("measures beside the shaft as the radial gap less the bar radius", (): void => {
    // Radial distance 1, bar radius 0.1: the surface gap is 0.9.
    assert.equal(admitQuadrupedEquipmentRod(at(0, 1, 0.5, 0.2), "a", "bar", 0.1, FROM, TO, 0.7), null);
    assert.equal(admitQuadrupedEquipmentRod(at(0, 1, 0.5, 0.2), "a", "bar", 0.1, FROM, TO, 0.6999), null);
    refuses(
      admitQuadrupedEquipmentRod(at(0, 1, 0.5, 0.2), "a", "bar", 0.1, FROM, TO, 0.75),
    );
  });

  test("measures past a flat cap as the hypotenuse of the axial and radial excess", (): void => {
    // Axial excess 1 past z = 1, radial excess 0.3 - 0.1: the gap is hypot(0.2, 1).
    const gap: number = Math.hypot(0.2, 1);
    assert.equal(admitQuadrupedEquipmentRod(at(0.3, 0, 2, 0.5), "a", "bar", 0.1, FROM, TO, gap - 0.5 - 1e-9), null);
    refuses(
      admitQuadrupedEquipmentRod(at(0.3, 0, 2, 0.5), "a", "bar", 0.1, FROM, TO, gap - 0.5 + 1e-9),
    );
  });

  test("refuses a sphere whose centre lies inside the bar", (): void => {
    refuses(
      admitQuadrupedEquipmentRod(at(0, 0, 0.5, 0.01), "a", "bar", 0.1, FROM, TO, 0),
    );
  });

  test("admits any bar without spheres", (): void => {
    assert.equal(admitQuadrupedEquipmentRod([], "a", "bar", 0.1, FROM, TO, 100), null);
  });
});
