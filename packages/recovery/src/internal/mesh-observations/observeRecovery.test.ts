import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoverySourceLineage } from "@automovie/interface";

import { recoveryReasons } from "../test/recoveryReasons";
import { observeRecovery } from "./observeRecovery";

describe("observeRecovery", (): void => {
  test("preserves acquisition lineage separately from source-free geometry", (): void => {
    const input: Parameters<typeof observeRecovery>[0] =
      {
        verticesMm: [
          [0, 0, 0],
          [3, 0, 0],
          [0, 0, 3],
          [0, 3, 0],
        ],
        triangles: [
          [0, 3, 1],
          [0, 2, 3],
          [0, 1, 2],
          [1, 3, 2],
        ],
        axis: [0, 1, 0],
        reference: [1, 0, 0],
        stepMm: 1,
        toleranceMm: 0.01,
        chordToleranceMm: 0.01,
        maxSections: 32,
        maxSpans: 32,
        exactCoordinateAliases: false,
        sourceOrientationSign: 1,
        cornerDegrees: 45,
      };
    const before: string = JSON.stringify(input);
    const baseline: ReturnType<typeof observeRecovery> =
      observeRecovery(input);
    let polls: number = 0;
    observeRecovery(input, {
      cancelled: (): boolean => {
        ++polls;
        return false;
      },
    });
    let probe: number = 0;
    const interrupted: ReturnType<typeof observeRecovery> = observeRecovery(input, {
      cancelled: (): boolean => ++probe === polls,
    });
    assert.ok(!interrupted.success && interrupted.type === "cancelled");
    assert.equal(interrupted.errors[0]?.path, "mesh-publication");
    assert.deepEqual(interrupted.value, baseline.value);
    assert.deepEqual(interrupted.warnings, baseline.warnings);
    const records: IAutoMovieRecoverySourceLineage[] = [];
    const observed: ReturnType<typeof observeRecovery> =
      observeRecovery(input, {
        onSourceLineage: (record: IAutoMovieRecoverySourceLineage): void => {
          records.push({
            ...record,
            sourceTriangleIds: [...record.sourceTriangleIds],
          });
        },
      });
    if (
      !baseline.success ||
      baseline.value === null ||
      (baseline.type !== "complete" && baseline.type !== "partial") ||
      !observed.success ||
      observed.value === null ||
      (observed.type !== "complete" && observed.type !== "partial")
    )
      throw new Error(
        "Generic tetrahedron observation must publish coefficients",
      );
    assert.deepStrictEqual(
      JSON.stringify(observed.value),
      JSON.stringify(baseline.value),
      "observer leaves source-free result unchanged",
    );
    assert.deepStrictEqual(
      JSON.stringify(input),
      before,
      "source arrays remain unchanged",
    );
    const interior: IAutoMovieRecoverySourceLineage[] = records.filter(
      (record: IAutoMovieRecoverySourceLineage): boolean =>
        record.coordinateMm > 0 && record.coordinateMm < 3,
    );
    assert.equal(interior.length > 0, true, "interior cuts deliver lineage");
    for (const record of interior) {
      assert.deepStrictEqual(
        [...record.sourceTriangleIds].sort(
          (a: number, b: number): number => a - b,
        ),
        [0, 1, 3],
        "original side ordinals survive",
      );
      assert.equal(
        record.publication.success
          ? record.publication.type
          : record.publication.type,
        "closed",
        "interior cut is closed",
      );
      if (!record.publication.success || record.publication.type !== "closed")
        throw new Error("Closed tetrahedron cut expected");
      const section: NonNullable<typeof observed.value>["loft"]["sections"][number] | undefined =
        observed.value.loft.sections.find(
          (candidate: NonNullable<typeof observed.value>["loft"]["sections"][number]): boolean =>
            candidate.coordinateMm === record.coordinateMm,
        );
      assert.deepStrictEqual(
        section?.loops[record.publication.loopIndex]?.curve.name,
        record.publication.curveName,
        "lineage names its published curve",
      );
    }
    const open: Parameters<typeof observeRecovery>[0] = {
      ...input,
      verticesMm: [
        [0, 0, 0],
        [3, 0, 0],
        [0, 3, 0],
      ],
      triangles: [[0, 1, 2]],
    };
    const openRecords: IAutoMovieRecoverySourceLineage[] = [];
    const opened: ReturnType<typeof observeRecovery> =
      observeRecovery(open, {
        onSourceLineage: (record: IAutoMovieRecoverySourceLineage): void => {
          openRecords.push(record);
        },
      });
    if (
      !opened.success ||
      opened.value === null ||
      (opened.type !== "complete" && opened.type !== "partial")
    )
      throw new Error("Open triangle must retain its partial observation");
    assert.equal(
      openRecords.some(
        (record: IAutoMovieRecoverySourceLineage): boolean =>
          record.publication.success && record.publication.type === "open",
      ),
      true,
      "open contours deliver lineage",
    );
    for (const record of openRecords) {
      if (!record.publication.success || record.publication.type !== "open")
        continue;
      assert.deepStrictEqual(
        record.sourceTriangleIds,
        [0],
        "open source face ordinal",
      );
      const report: NonNullable<typeof opened.value>["reports"][number] | undefined =
        opened.value.reports.find(
          (candidate: NonNullable<typeof opened.value>["reports"][number]): boolean =>
            candidate.coordinateMm === record.coordinateMm,
        );
      assert.deepStrictEqual(
        report?.open[record.publication.reportIndex]?.curve.name,
        record.publication.curveName,
        "lineage names its open report",
      );
    }
    const failedRecords: IAutoMovieRecoverySourceLineage[] = [];
    observeRecovery(
      { ...input, maxSpans: 1 },
      {
        onSourceLineage: (record: IAutoMovieRecoverySourceLineage): void => {
          failedRecords.push(record);
        },
      },
    );
    assert.equal(
      failedRecords.some(
        (record: IAutoMovieRecoverySourceLineage): boolean =>
          !record.publication.success &&
          record.publication.type === "failed" &&
          record.publication.diagnostic.length > 0,
      ),
      true,
      "local fitting failure retains lineage",
    );
    let delivered: number = 0;
    const failed: ReturnType<typeof observeRecovery> =
      observeRecovery(input, {
        onSourceLineage: (): void => {
          delivered++;
          throw new Error("lineage observer failed");
        },
      });
    assert.equal(
      failed.type,
      "failed",
      "callback exception fails observation",
    );
    assert.deepStrictEqual(
      recoveryReasons(failed),
      ["lineage observer failed"],
      "observer exception remains visible",
    );
    assert.equal(delivered, 1, "failed callback stops delivery");
    assert.equal(failed.success, false);
    assert.equal(failed.value, null, "failed observer publishes no value");
    const during: AbortController = new AbortController();
    const cancelled: ReturnType<typeof observeRecovery> =
      observeRecovery(input, {
        cancelled: (): boolean => during.signal.aborted,
        onSourceLineage: (): void => {
          delivered++;
          during.abort();
        },
      });
    assert.equal(
      cancelled.type,
      "cancelled",
      "callback abort cancels observation",
    );
    assert.equal(delivered, 2, "abort stops further delivery");
    assert.equal(cancelled.success, false);
    assert.equal(cancelled.value, null, "cancelled observation publishes no value");
    const preaborted: ReturnType<
      typeof observeRecovery
    > = observeRecovery(input, {
      cancelled: (): boolean => during.signal.aborted,
      onSourceLineage: (): void => {
        delivered++;
      },
    });
    assert.equal(
      preaborted.type,
      "cancelled",
      "pre-abort preserves cancellation",
    );
    assert.equal(delivered, 2, "pre-abort delivers no lineage");
  });
});
