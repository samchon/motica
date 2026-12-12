import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { recoveryFinding } from "../operation-results/recoveryFinding";
import { recoveryReasons } from "../test/recoveryReasons";
import { recoveryPrismOracle as prism } from "../test/recovery/recoveryPrismOracle";
import { reconstructRecoveryModel } from "./reconstructRecoveryModel";

describe("reconstructRecoveryModel", (): void => {
  function reconstructWithoutChanging(
    input: prism.Input,
    options?: Parameters<typeof reconstructRecoveryModel>[1],
  ): ReturnType<typeof reconstructRecoveryModel> {
    const before: string = JSON.stringify(input);
    const result = reconstructRecoveryModel(input, options);
    assert.equal(JSON.stringify(input), before, "saved coefficients are unchanged");
    return result;
  }

  test("reconstructs the complete open-ended prism from saved sections", (): void => {
    const progress: [string, number, number][] = [];
    const result = reconstructWithoutChanging(prism.makeInput(false), {
      onProgress: (stage: string, done: number, total: number): void => {
        progress.push([stage, done, total]);
      },
    });
    assert.equal(result.type, "complete");
    prism.measure(result);
    assert.deepEqual(progress, [
      ["reconstruction", 0, 1],
      ["reconstruction", 1, 1],
    ]);
  });

  test("retains valid geometry and reports the unsupported disjoint domain", (): void => {
    const result = reconstructWithoutChanging(prism.makeInput(true));
    assert.ok(result.success && result.type === "partial" && result.value !== null);
    prism.measure(result);
    const warning = result.warnings?.find(({ kind }) => kind === "geometry");
    assert.ok(warning?.kind === "geometry");
    assert.equal(warning.severity, "warning");
    assert.equal(warning.source.path, "$input.intervals[0].groups[1]");
    assert.equal(warning.source.reason, "General domain intentionally unsupported");
    assert.ok(
      result.value.unresolved.some(
        (record) =>
          Math.abs(record.beforeMm) <= 1e-12 &&
          Math.abs(record.afterMm - 2) <= 1e-12 &&
          record.reason === "General domain intentionally unsupported",
      ),
    );
  });

  test("preserves an authored interval refusal and the independent lofted prism", (): void => {
    const input: prism.Input = prism.makeInput(false);
    const invalid: NonNullable<prism.Input["loft"]["intervals"]>[number] = {
      beforeMm: 0, afterMm: 4, groups: [],
    };
    const result = reconstructWithoutChanging({
      ...input,
      loft: { ...input.loft, intervals: [invalid, ...input.loft.intervals!] },
    });
    assert.ok(!result.success && result.type === "partial");
    const finding = result.errors[0];
    assert.ok(finding?.kind === "geometry");
    assert.equal(finding.source.path, "$input.intervals[0]");
    assert.equal(finding.severity, "error");
    assert.ok(result.value.model.parts.length > 0);
  });

  test("keeps successful geometry partial when the supplied sections are a prefix", (): void => {
    const input: prism.Input = {
      ...prism.makeInput(false),
      coverage: {
        complete: false,
        plannedSections: 3,
        retainedSections: 2,
        sourceRangeMm: [0, 4],
        observedStationRangeMm: [0, 2],
        unobservedStationRangeMm: [2, 4],
        missingSourceRangeMm: [2, 4],
      },
    };
    const result = reconstructWithoutChanging(input);
    assert.equal(result.type, "partial");
    prism.measure(result);
  });

  test("refuses a bundle without interval incidence", (): void => {
    const input: prism.Input = prism.makeInput(false);
    const { intervals: _intervals, ...loft } = input.loft;
    const refused = reconstructWithoutChanging({ ...input, loft });
    assert.deepEqual(
      [refused.operator, refused.success, refused.type, refused.value, recoveryReasons(refused)],
      ["contour-v1", false, "refused", null, ["A saved cubic bundle with explicit interval incidence is required"]],
    );
  });

  test("keeps section advice on a successful reconstruction and on cancellation", (): void => {
    const input: prism.Input = prism.makeInput(false);
    const finding: ReturnType<typeof recoveryFinding> = recoveryFinding(
      "$input.section", "coverage", "The observed section has limited coverage",
    );
    input.reports[0]!.findings = [finding];
    const completed: ReturnType<typeof reconstructRecoveryModel> = reconstructWithoutChanging(input);
    assert.ok(completed.success);
    assert.deepEqual(completed.warnings, [{ ...finding, path: "$input.reports[0].section" }]);
    let polls: number = 0;
    const cancelled: ReturnType<typeof reconstructRecoveryModel> = reconstructWithoutChanging(input, {
      cancelled: (): boolean => ++polls === 3,
    });
    assert.equal(cancelled.type, "cancelled");
    assert.deepEqual(cancelled.warnings, completed.warnings);
    assert.deepEqual(cancelled.value, completed.value);
  });

  test("names the stage a cancellation stopped", (): void => {
    const completed: ReturnType<typeof reconstructRecoveryModel> = reconstructWithoutChanging(prism.makeInput(false));
    assert.ok(completed.success);
    const stops: string[][] = [];
    for (let at: number = 1; at <= 4; at++) {
      let polls: number = 0;
      const result: ReturnType<typeof reconstructRecoveryModel> = reconstructWithoutChanging(prism.makeInput(false), {
        cancelled: (): boolean => ++polls >= at,
      });
      assert.equal(result.type, "cancelled");
      assert.deepEqual(result.value, at < 3 ? null : completed.value);
      if (at >= 3) assert.deepEqual(result.warnings, completed.warnings);
      stops.push(recoveryReasons(result));
    }
    assert.deepEqual(stops, [
      ["Cancelled before reconstruction"],
      ["Cancelled before reconstruction"],
      ["Cancelled before publication"],
      ["Cancelled before publication"],
    ]);
  });
});
