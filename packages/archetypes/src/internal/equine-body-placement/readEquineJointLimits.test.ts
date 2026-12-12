import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { readEquineJointLimits } from "./readEquineJointLimits";

describe("readEquineJointLimits", (): void => {
  test("bounds a measured joint by its cohorts' envelope two standard deviations past their means", (): void => {
    const carpus = readEquineJointLimits("leftForeCannon");
    assert.equal(carpus.joint, "foreCarpus");
    assert.ok(carpus.limits !== null);
    assert.equal(carpus.limits.side, "caudal");
    // Flexion 30.6 ± 4.9 and 31 ± 4: the lower envelope is the first cohort's; extension 184.1 ± 3.1 and 183 ± 3: the upper is also the first's.
    assert.ok(Math.abs(carpus.limits.flexion - (30.6 - 2 * 4.9)) <= 1e-12, `flexion ${carpus.limits.flexion}`);
    assert.ok(Math.abs(carpus.limits.extension - (184.1 + 2 * 3.1)) <= 1e-12, `extension ${carpus.limits.extension}`);
  });

  test("gives no bounds for a joint no retained table measures", (): void => {
    for (const bone of ["leftHindFemur", "neck", "tailTip", "jaw"] as const)
      assert.deepEqual(readEquineJointLimits(bone), { joint: null, observations: null, limits: null });
  });
});
