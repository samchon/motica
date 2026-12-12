import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieDeliveryContentAudit } from "@automovie/interface";

import { deliveryLoudnessFindings } from "./deliveryLoudnessFindings";

describe("deliveryLoudnessFindings", (): void => {
  const TARGETS: NonNullable<
    IAutoMovieDeliveryContentAudit.IProps["expected"]["loudness"]
  > = { integratedLufs: -23, toleranceLu: 1, maximumTruePeakDbtp: -1 };

  /** A decoded audio stream with the measured loudness. */
  function stream(
    integratedLufs: number | null,
    truePeakDbtp: number | null,
  ): IAutoMovieDeliveryContentAudit.IDecodedStream {
    return {
      success: true,
      index: 1,
      start: { ticks: 0, timeBase: [1, 1] },
      end: { ticks: 1, timeBase: [1, 1] },
      continuous: true,
      sampleRate: 48_000,
      loudness: { integratedLufs, truePeakDbtp },
      observations: [],
    };
  }

  test("accepts loudness within the tolerance and a peak at the maximum", (): void => {
    assert.deepEqual(deliveryLoudnessFindings(stream(-22, -1), TARGETS), []);
    assert.deepEqual(deliveryLoudnessFindings(stream(-24, null), TARGETS), []);
  });

  test("blocks loudness beyond the tolerance with the measured miss", (): void => {
    assert.deepEqual(deliveryLoudnessFindings(stream(-20.5, -3), TARGETS), [
      {
        kind: "loudness",
        blocking: true,
        media: "audio",
        streamIndex: 1,
        measuredLufs: -20.5,
        targetLufs: -23,
        toleranceLu: 1,
        reason:
          "Integrated loudness -20.50 LUFS misses the -23 LUFS target by 2.50 LU, beyond 1 LU",
      },
    ]);
  });

  test("blocks a stream without an integrated measurement", (): void => {
    assert.deepEqual(deliveryLoudnessFindings(stream(null, -3), TARGETS), [
      {
        kind: "loudness",
        blocking: true,
        media: "audio",
        streamIndex: 1,
        measuredLufs: null,
        targetLufs: -23,
        toleranceLu: 1,
        reason:
          "The decoded audio has no integrated loudness to compare with the -23 LUFS target",
      },
    ]);
  });

  test("blocks a true peak over the maximum", (): void => {
    assert.deepEqual(deliveryLoudnessFindings(stream(-23, -0.25), TARGETS), [
      {
        kind: "true-peak",
        blocking: true,
        media: "audio",
        streamIndex: 1,
        measuredDbtp: -0.25,
        maximumDbtp: -1,
        reason: "True peak -0.25 dBTP exceeds the -1 dBTP maximum",
      },
    ]);
  });
});
