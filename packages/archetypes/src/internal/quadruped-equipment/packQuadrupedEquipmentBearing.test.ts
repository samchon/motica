import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { isArchetypeError } from "../seeded-parameters/isArchetypeError";
import type { IQuadrupedEquipmentPlan } from "./IQuadrupedEquipmentPlan";
import { packQuadrupedEquipmentBearing } from "./packQuadrupedEquipmentBearing";
import { prepareQuadrupedEquipmentPlan } from "./prepareQuadrupedEquipmentPlan";

type Rod = Parameters<IQuadrupedEquipmentPlan["rod"]>;

// The barrel's axis lies 0.25 m below a 1.5 m back: its oval is 0.3 m across
// and 0.25 m deep about (0, 1.25).
const RIG: Parameters<typeof packQuadrupedEquipmentBearing>[1] = {
  back: 1.5,
  barrel: { halfWidth: 0.3, halfDepth: 0.25 },
};

const PACK: Parameters<typeof packQuadrupedEquipmentBearing>[2] = {
  length: 0.6,
  railRadius: 0.02,
  clearance: 0.005,
};

function recording(): { plan: IQuadrupedEquipmentPlan; rods: Rod[] } {
  const rods: Rod[] = [];
  const plan: IQuadrupedEquipmentPlan = {
    ...prepareQuadrupedEquipmentPlan("ox"),
    rod: (...rod: Rod): boolean => {
      rods.push(rod);
      return true;
    },
  };
  return { plan, rods };
}

describe("packQuadrupedEquipmentBearing", (): void => {
  test("seats the rail on the flank vertex facing a level frame rail and links both ends", (): void => {
    for (const [side, sign] of [
      ["left", 1],
      ["right", -1],
    ] as const) {
      const { plan, rods } = recording();
      packQuadrupedEquipmentBearing(plan, RIG, PACK, side, { x: sign * 0.5, y: 1.25, z: 0 }, "#000000");
      // The flank's widest vertex, pushed out one rail radius along its normal.
      const x: number = sign * 0.32;
      assert.deepEqual(rods, [
        [`pack-${side}-bearing`, 0.02, { x, y: 1.25, z: -0.3 }, { x, y: 1.25, z: 0.3 }, "#000000", 0.005],
        [`pack-${side}-bearing-link--1`, 0.02, { x, y: 1.25, z: -0.3 }, { x: sign * 0.5, y: 1.25, z: -0.3 }, "#000000", 0.005],
        [`pack-${side}-bearing-link-1`, 0.02, { x, y: 1.25, z: 0.3 }, { x: sign * 0.5, y: 1.25, z: 0.3 }, "#000000", 0.005],
      ]);
    }
  });

  test("seats a raised frame rail on a closed-upper-flank vertex that leaves a full rail radius above its tangent plane", (): void => {
    const { plan, rods } = recording();
    const rail: IAutoMovieVector3 = { x: 0.35, y: 1.7, z: 0 };
    packQuadrupedEquipmentBearing(plan, RIG, PACK, "left", rail, "#000000");
    const [first] = rods;
    assert.ok(first !== undefined, "a rail is laid");
    const at: IAutoMovieVector3 = first[2];
    // The seat is a ring vertex of the oval pushed out along its normal.
    const vertex = { x: at.x, y: at.y - 1.25 };
    const angles: number[] = Array.from({ length: 9 }, (_: unknown, j: number): number => (j * Math.PI) / 16);
    const matched: number | undefined = angles.find((angle: number): boolean => {
      const normal = { x: 0.25 * Math.cos(angle), y: 0.3 * Math.sin(angle) };
      const scale: number = Math.hypot(normal.x, normal.y);
      return (
        Math.abs(0.3 * Math.cos(angle) + (0.02 * normal.x) / scale - vertex.x) <= 1e-12 &&
        Math.abs(0.25 * Math.sin(angle) + (0.02 * normal.y) / scale - vertex.y) <= 1e-12
      );
    });
    assert.ok(matched !== undefined && matched > 0);
    // The frame rail clears that vertex's tangent plane by at least a rail
    // radius.
    const normal = { x: 0.25 * Math.cos(matched), y: 0.3 * Math.sin(matched) };
    const scale: number = Math.hypot(normal.x, normal.y);
    const projection: number =
      (normal.x * (rail.x - 0.3 * Math.cos(matched)) +
        normal.y * (rail.y - 1.25 - 0.25 * Math.sin(matched))) /
      scale;
    assert.ok(projection >= 0.02);
  });

  test("refuses a frame rail too close to the flank for any vertex", (): void => {
    const { plan } = recording();
    assert.equal(packQuadrupedEquipmentBearing(plan, RIG, PACK, "left", { x: 0.31, y: 1.25, z: 0 }, "#000000"), false);
    const error: (typeof plan.findings)[number] | undefined = plan.findings[0];
    assert.ok(isArchetypeError(error) && error.archetype === "ox" && error.axis.endsWith("pack.bearing"));
  });
});
