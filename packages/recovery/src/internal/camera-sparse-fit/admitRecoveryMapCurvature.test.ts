import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { admitRecoveryMapCurvature } from "./admitRecoveryMapCurvature";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("admitRecoveryMapCurvature", (): void => {
  test("accounts for curvature work before admitting the retained arrays", (): void => {
    // The camera and point dimensions determine the retained coefficients
    // before any curvature can be admitted.
    let charged: number = 0;
    function charge(work: number): undefined {
      charged += work;
    }
    const roomy = requireRecoveryValue(admitRecoveryMapCurvature(6, 2, 4, 100, 100000, 100000, charge));
    assert.equal(roomy.eligible, true, "eligible");
    assert.equal(roomy.retainedEntries, 10060, "retained");
    assert.equal(roomy.work, 718976, "work");
    assert.equal(charged, 512, "charged");
    const tight = requireRecoveryValue(admitRecoveryMapCurvature(6, 2, 4, 100, 5000, 100000, charge));
    assert.equal(tight.eligible, false, "not eligible");
    assert.equal(tight.retainedEntries, 356, "fixed only");
  });

  test("refuses a zero base", (): void => {
    const refused = admitRecoveryMapCurvature(6, 2, 4, 0, 100000, 100000, (): undefined => undefined);
    assert.equal(refused.success, false);
    assert.match(refused.errors[0]!.reason, /bounded requested metadata/u);
    assert.equal(refused.value, null);
  });
});
