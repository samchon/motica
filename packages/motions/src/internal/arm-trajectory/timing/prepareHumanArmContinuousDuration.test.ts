import assert from "node:assert/strict";
import { test } from "vitest";

import { HUMAN_ARM_COORDINATE_ACCELERATIONS } from "./HUMAN_ARM_COORDINATE_ACCELERATIONS";
import { HUMAN_ARM_COORDINATE_RATES } from "./HUMAN_ARM_COORDINATE_RATES";
import { closeHumanArmPaceDuration } from "./closeHumanArmPaceDuration";
import { prepareHumanArmContinuousDuration } from "./prepareHumanArmContinuousDuration";

/** One rest-to-rest quintic has fixed velocity and acceleration peaks. */
test("measures a continuous duration through changes in the authored clock", () => {
  const travel = 45;
  const expected = Math.max(
    1.875 * travel / HUMAN_ARM_COORDINATE_RATES[0]!,
    Math.sqrt((10 / Math.sqrt(3)) * travel / HUMAN_ARM_COORDINATE_ACCELERATIONS[0]!),
  );
  const rest = [[0]];
  const back = [[travel]];
  for (const authored of [0.2, 0.205, 0.21, 0.225, 0.24]) {
    const required = prepareHumanArmContinuousDuration({
      n: 2,
      open: false,
      times: [0, authored],
      free: [[0]],
      bounds: [[[0, travel]]],
      rest,
      back,
    })([[rest[0]!, back[0]!]]);
    assert.ok(Math.abs(required - expected) < 1e-12, `${authored} s`);
    const outward = closeHumanArmPaceDuration(required);
    assert.ok(outward > required && outward - required < 1e-12);
  }
});
