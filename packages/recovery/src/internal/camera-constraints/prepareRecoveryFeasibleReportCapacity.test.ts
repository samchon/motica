import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { prepareRecoveryFeasibleReportCapacity } from "./prepareRecoveryFeasibleReportCapacity";

describe("prepareRecoveryFeasibleReportCapacity", (): void => {
  test("reserves report storage inside both scene and fit limits", (): void => {
    // Each retained report and its pending slot reserve 512 entries; the fit
    // keeps its own independent reserve.
    assert.deepEqual(
      prepareRecoveryFeasibleReportCapacity(4096, 2048, 1),
      { success: true, value: { sceneEntries: 3072, fitEntries: 1536, reservedEntries: 1024 } },
      "the fit's own limit",
    );
    assert.deepEqual(
      prepareRecoveryFeasibleReportCapacity(1600, 4096, 0),
      { success: true, value: { sceneEntries: 1088, fitEntries: 1088, reservedEntries: 512 } },
      "the scene's remainder",
    );
  });

  test("refuses when everything is reserved and for a zero scene", (): void => {
    const result: ReturnType<typeof prepareRecoveryFeasibleReportCapacity> =
      prepareRecoveryFeasibleReportCapacity(2048, 2048, 3);
    assert.ok(!result.success, "everything reserved");
    assert.equal(result.value, null);
    assert.deepEqual(
      result.errors.map(({ kind, path, value }) => [kind, path, value]),
      [["feasible-capacity", "$sceneEntries", { resource: "resident", required: 2048, limit: 2048 }]],
    );
    assert.throws(() => prepareRecoveryFeasibleReportCapacity(0, 2048, 0), "a zero scene");
  });
});
