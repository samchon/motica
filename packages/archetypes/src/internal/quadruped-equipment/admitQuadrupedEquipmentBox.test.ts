import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { isArchetypeError } from "../seeded-parameters/isArchetypeError";
import type { AutoMovieArchetypeQuadrupedEquipment } from "../../animals/AutoMovieArchetypeQuadrupedEquipment";
import { admitQuadrupedEquipmentBox } from "./admitQuadrupedEquipmentBox";

const SIZE = { x: 2, y: 2, z: 2 };
const AT = { x: 0, y: 0, z: 0 };

function at(
  x: number,
  y: number,
  z: number,
  radius: number,
): AutoMovieArchetypeQuadrupedEquipment.ISphere[] {
  return [{ id: "s", radius, centre: { x, y, z } }];
}

function refuses(error: IAutoMovieArchetypeError | null): void {
  assert.ok(isArchetypeError(error) && error.axis === "equipment.pad");
}

describe("admitQuadrupedEquipmentBox", (): void => {
  test("measures a face gap along its normal", (): void => {
    // The centre sits 3 above a unit half-height box: the face gap is 2.
    assert.equal(admitQuadrupedEquipmentBox(at(0, 3, 0, 1), "a", "pad", SIZE, AT, 0.999), null);
    refuses(admitQuadrupedEquipmentBox(at(0, 3, 0, 1), "a", "pad", SIZE, AT, 1.001));
  });

  test("measures a corner gap as the Euclidean distance to the corner", (): void => {
    // The centre is (1, 1, 1) beyond the corner: the gap is sqrt(3).
    const gap: number = Math.sqrt(3);
    assert.equal(admitQuadrupedEquipmentBox(at(2, 2, 2, 0.5), "a", "pad", SIZE, AT, gap - 0.5 - 1e-9), null);
    refuses(
      admitQuadrupedEquipmentBox(at(2, 2, 2, 0.5), "a", "pad", SIZE, AT, gap - 0.5 + 1e-9),
    );
  });

  test("places the box at its centre", (): void => {
    // Moved 10 along x, the nearest face point is (9, 1, 0): the gap is hypot(9, 2).
    assert.equal(admitQuadrupedEquipmentBox(at(0, 3, 0, 1), "a", "pad", SIZE, { x: 10, y: 0, z: 0 }, 5), null);
  });
});
