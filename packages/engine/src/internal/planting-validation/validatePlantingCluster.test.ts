import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMoviePlantingCluster } from "@automovie/interface";

import { validatePlantingCluster } from "./validatePlantingCluster";

function bed(partial: Partial<IAutoMoviePlantingCluster> = {}): IAutoMoviePlantingCluster {
  return {
    id: "bed",
    domain: "shrub",
    count: 3,
    anchor: { x: 1, y: 0, z: 2 },
    extent: { x: 2, z: 2 },
    seed: -7,
    minSpacing: 0.5,
    attempts: 4,
    scale: { min: { x: 1, y: 1, z: 1 }, max: { x: 1.5, y: 2, z: 1 } },
    yawJitter: 1,
    ...partial,
  };
}

function refusals(cluster: IAutoMoviePlantingCluster): [string, string, string][] {
  const validation = validatePlantingCluster({ cluster });
  return validation.success
    ? []
    : validation.errors.map((v) => [v.kind, v.path, v.expected]);
}

test("admits a cluster on its closed bounds", () => {
  assert.deepEqual(validatePlantingCluster({ cluster: bed() }), { success: true, value: null });
  assert.deepEqual(
    validatePlantingCluster({
      cluster: bed({
        count: 10_000,
        extent: { x: 0, z: 0 },
        minSpacing: 0,
        attempts: 64,
        yawJitter: 0,
        seed: Number.MAX_SAFE_INTEGER,
      }),
    }),
    { success: true, value: null },
  );
});

test("refuses member and attempt counts outside their integer ranges", () => {
  assert.deepEqual(refusals(bed({ count: 0, attempts: 65 })), [
    ["type", "$input.count", "member count must be an integer within [1, 10000]"],
    ["type", "$input.attempts", "placement attempts must be an integer within [1, 64]"],
  ]);
  assert.deepEqual(refusals(bed({ count: 2.5 })), [
    ["type", "$input.count", "member count must be an integer within [1, 10000]"],
  ]);
});

test("refuses a negative extent or spacing and a fractional seed", () => {
  assert.deepEqual(
    refusals(bed({ extent: { x: -1, z: -0.5 }, seed: 0.5, minSpacing: -1 })),
    [
      ["range", "$input.extent.x", "extent x must be within [0, Infinity]"],
      ["range", "$input.extent.z", "extent z must be within [0, Infinity]"],
      ["type", "$input.seed", "cluster seed must be a safe integer"],
      ["range", "$input.minSpacing", "minimum spacing must be within [0, Infinity]"],
    ],
  );
  assert.deepEqual(refusals(bed({ seed: 2 ** 53 })), [
    ["type", "$input.seed", "cluster seed must be a safe integer"],
  ]);
});

test("refuses a non-positive minimum scale and a maximum below it", () => {
  assert.deepEqual(
    refusals(
      bed({ scale: { min: { x: 0, y: 2, z: 1 }, max: { x: 1, y: 1.5, z: 1 } } }),
    ),
    [
      ["range", "$input.scale.min.x", "minimum scale x must be within (0, Infinity]"],
      ["range", "$input.scale.max.y", "maximum scale y must be within [2, Infinity]"],
    ],
  );
});

test("refuses yaw jitter above one", () => {
  const validation = validatePlantingCluster({ cluster: bed({ yawJitter: 1.5 }) });
  assert.deepEqual(validation, {
    success: false,
    value: null,
    errors: [
      {
        domain: "constraint",
        kind: "range",
        path: "$input.yawJitter",
        expected: "yaw jitter must be within [0, 1]",
        reason: "yaw jitter must be within [0, 1]",
        fix: "Use a value for $input.yawJitter that meets the requirement (yaw jitter must be within [0, 1])",
        value: 1.5,
        severity: "error",
      },
    ],
  });
});
