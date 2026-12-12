import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoveryChartPhysicalJet } from "./createRecoveryChartPhysicalJet";

describe("createRecoveryChartPhysicalJet", (): void => {
  const input: Parameters<typeof createRecoveryChartPhysicalJet>[0] = {
    pointsMm: [[10, 20, 30], [12, 20, 30], [11, 24, 30]],
    parameters: [[0, 0], [1, 0], [0, 1]],
    bounds: [0, 2, 0, 4],
    lengthMm: 8,
  };

  test("converts a sheared triangle into two orthogonal physical derivative observations", (): void => {
    // World X moves chart u by 1/2 per mm. World Y moves chart u,v by
    // (-1/8, 1/4) per mm. These directions are scaled by length 8 and
    // divided by the respective leaf widths 2 and 4.
    assert.deepEqual(requireRecoveryValue(createRecoveryChartPhysicalJet(input)), {
      directions: [
        { du: 2, dv: 0, targetMm: [8, 0, 0] },
        { du: -0.5, dv: 0.5, targetMm: [0, 8, 0] },
      ],
      sourceAreaMm2: 4,
      determinantUv: 1,
      tangentScaleRatio: 0.5,
      reconstructionErrorMm: 0,
    });
  });

  test("refuses a degenerate leaf, a reversed UV orientation and a collinear triangle", (): void => {
    const cases: [Partial<typeof input>, RegExp][] = [
      [{ bounds: [0, 0, 0, 4] }, /positive representable affine leaf/u],
      [{ parameters: [[0, 0], [0, 1], [1, 0]] }, /UV orientation/u],
      [{ pointsMm: [[10, 20, 30], [12, 20, 30], [13, 20, 30]] }, /tangent frame is unresolved/u],
    ];
    for (const [changes, reason] of cases) {
      const result = createRecoveryChartPhysicalJet({ ...input, ...changes });
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.match(result.errors[0]!.reason, reason);
    }
  });
});
