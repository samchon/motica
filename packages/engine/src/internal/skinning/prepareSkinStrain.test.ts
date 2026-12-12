import type { IAutoMovieMesh } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { prepareSkinStrain } from "./prepareSkinStrain";

/**
 * @evidence contracts/development/common.md#meaningful-documentation An in-plane turn and a reflection have identical principal stretches. Only one reverses the face in a fixed tangent frame.
 * @evidence contracts/development/testing.md#behavioral-verification Feed a single workspace rotated and reflected copies of an equilateral face with identity and rank-deficient transport, then repeat the first pose.
 * @evidence contracts/development/testing.md#independent-expectations The screen preserves the centroid. On an equilateral face of circumradius r the two zero-mean stiffness modes have eigenvalue √3/2. The lumped mass is √3 r²/4 per vertex. With screening length r/32 this weights the predicted map by 1/513 and the supplied map by 512/513. A 45° turn keeps positive winding. A reflection gives negative winding unless the orientation constraint acts. A rank-one transport determines no front.
 */
test("preserves a regular in-plane turn and repairs reversed winding only in a defined frame", (): void => {
  const r: number = 0.1;
  const height: number = r * Math.sqrt(3) / 2;
  const mesh: IAutoMovieMesh = {
    positions: [r, 0, 0, -r / 2, height, 0, -r / 2, -height, 0],
    normals: null,
    uvs: null,
    indices: null,
    skin: {
      joints: ["hips", "spine"],
      boneIndices: [0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0],
      weights: [0.5, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0.5, 0.5, 0, 0],
      // At relative residual 0.001 the absolute fit error is at most
      // 0.001 × 2√3 r / 512 < 1 μm, using the minimum screened eigenvalue.
      strain: { maximum: 2, radii: [r / 32, r / 32] },
    },
  };
  const reconstruct: ReturnType<ReturnType<typeof prepareSkinStrain>["instantiate"]> =
    prepareSkinStrain(mesh).instantiate();
  for (const [turn, rank] of [[true, 2], [false, 1], [false, 2], [true, 2]] as const) {
    const p: Float64Array = new Float64Array(9);
    const screened: Float64Array = new Float64Array(9);
    for (let i: number = 0; i < 9; i += 3) {
      const x: number = mesh.positions[i]!;
      const y: number = mesh.positions[i + 1]!;
      p[i] = turn ? (x - y) * Math.SQRT1_2 : -x;
      p[i + 1] = turn ? (x + y) * Math.SQRT1_2 : y;
      screened[i] = (512 * p[i]! + x) / 513;
      screened[i + 1] = (512 * p[i + 1]! + (rank === 2 ? y : 0)) / 513;
    }
    reconstruct(p, (
      vertices: Int32Array,
      out: Float64Array,
      slots: Int32Array,
    ): void => {
      out.fill(0);
      for (const vertex of vertices) {
        const start: number = slots[vertex]!;
        out[start] = 1;
        if (rank === 2) out[start + 4] = 1;
      }
    });
    if (turn || rank === 1) {
      // Compare the fit within the one-micrometre placement tolerance.
      for (let i: number = 0; i < 9; ++i)
        assert.ok(
          Math.abs(p[i]! - screened[i]!) < 1e-6,
          `turn ${turn}, rank ${rank}, coordinate ${i}, error ${p[i]! - screened[i]!} m`,
        );
    } else {
      const area: number =
        (p[3]! - p[0]!) * (p[7]! - p[1]!) -
        (p[4]! - p[1]!) * (p[6]! - p[0]!);
      assert.ok(area > 0, `oriented double area ${area} m²`);
    }
  }
});
