import assert from "node:assert/strict";
import { describe, test } from "vitest";

import type { IHumanFaceUnitsRegion } from "./IHumanFaceUnitsRegion";
import { fitHumanFaceUnitJaw } from "./fitHumanFaceUnitJaw";

/** Five teeth points after one face vertex, metres. */
const TEETH: number[] = [
  0.09, 1.49, 0.0, 0.085, 1.488, 0.012, 0.085, 1.488, -0.012, 0.06, 1.485,
  0.022, 0.07, 1.47, 0.0,
];

/** A turn of 12 degrees about a tilted axis, and a slide. */
const AXIS: number[] = [0.2, 0.3, -0.9].map(
  (c: number): number => c / Math.hypot(0.2, 0.3, 0.9),
);
const HALF: number = (12 * Math.PI) / 360;
const ROTATION: [number, number, number, number] = [
  AXIS[0]! * Math.sin(HALF),
  AXIS[1]! * Math.sin(HALF),
  AXIS[2]! * Math.sin(HALF),
  Math.cos(HALF),
];
const TRANSLATION: number[] = [0.004, -0.002, 0.001];

const rotate = (p: readonly number[]): number[] => {
  const [x, y, z, w] = ROTATION;
  const tx: number = 2 * (y * p[2]! - z * p[1]!);
  const ty: number = 2 * (z * p[0]! - x * p[2]!);
  const tz: number = 2 * (x * p[1]! - y * p[0]!);
  return [
    p[0]! + w * tx + (y * tz - z * ty),
    p[1]! + w * ty + (z * tx - x * tz),
    p[2]! + w * tz + (x * ty - y * tx),
  ];
};

describe("fitHumanFaceUnitJaw", (): void => {
  test("recovers the rigid motion a target gives the teeth", (): void => {
    const deltas: number[] = [];
    for (let t: number = 0; t < 5; ++t) {
      const p: number[] = TEETH.slice(3 * t, 3 * t + 3);
      const moved: number[] = rotate(p);
      for (let a: number = 0; a < 3; ++a)
        deltas.push(moved[a]! + TRANSLATION[a]! - p[a]!);
    }
    const region = {
      units: {
        vertexCount: 6,
        teethStart: 1,
        targets: [
          {
            name: "jawLeft",
            pack: "faceunits01",
            indices: Uint16Array.of(1, 2, 3, 4, 5),
            deltas: Float32Array.from(deltas),
          },
        ],
      },
      warped: Float64Array.from([0, 0, 0, ...TEETH]),
      spline: { linear: [1, 0, 0, 0, 1, 0, 0, 0, 1] },
    } as unknown as IHumanFaceUnitsRegion;
    const motion = fitHumanFaceUnitJaw(region, "jawLeft")!;
    const sign: number = Math.sign(motion.rotation[3]);
    for (let a: number = 0; a < 4; ++a)
      assert.ok(Math.abs(sign * motion.rotation[a]! - ROTATION[a]!) < 1e-6, `rotation ${a}`);
    for (let a: number = 0; a < 3; ++a)
      assert.ok(Math.abs(motion.translation[a]! - TRANSLATION[a]!) < 1e-6, `translation ${a}`);
    assert.equal(fitHumanFaceUnitJaw(region, "jawOpen"), null);
  });
});
