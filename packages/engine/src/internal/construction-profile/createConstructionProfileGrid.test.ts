import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMoviePreparedConstructionProfile } from "@automovie/interface";


import { createConstructionProfileGrid } from "./createConstructionProfileGrid";

describe("createConstructionProfileGrid", () => {
  const prepared = { definition: { loops: [] } } as unknown as IAutoMoviePreparedConstructionProfile.IPrepared;

  test("refuses a chord tolerance that is not positive", () => {
    for (const tolerance of [0, -1]) {
      const result = createConstructionProfileGrid(prepared, tolerance);
      assert.ok(!result.success);
      assert.match(result.errors[0]!.reason, /positive millimetre chord tolerance/);
      assert.equal(result.errors[0]!.value, tolerance);
    }
  });

  test("reads no grid for a profile without loops", () => {
    assert.deepEqual(createConstructionProfileGrid(prepared, 0.1), { success: true, value: [] });
  });
});
