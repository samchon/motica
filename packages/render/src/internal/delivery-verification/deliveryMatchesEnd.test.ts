import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieDeliveryContentAudit } from "@automovie/interface";

import { deliveryMatchesEnd } from "./deliveryMatchesEnd";

describe("deliveryMatchesEnd", (): void => {
  /** A decoded stream ending at `end`. */
  function stream(
    end: IAutoMovieDeliveryContentAudit.ITimestamp,
    sampleRate?: number,
  ): IAutoMovieDeliveryContentAudit.IDecodedStream {
    return {
      success: true,
      index: 0,
      start: { ticks: 0, timeBase: [1, 1] },
      end,
      continuous: true,
      ...(sampleRate === undefined ? {} : { sampleRate }),
      observations: [],
    };
  }

  test("matches video at exactly the film's end", (): void => {
    const filmEnd: IAutoMovieDeliveryContentAudit.ITimestamp = {
      ticks: 48,
      timeBase: [1, 24],
    };
    assert.equal(
      deliveryMatchesEnd("video", stream({ ticks: 2, timeBase: [1, 1] }), filmEnd),
      true,
    );
    assert.equal(
      deliveryMatchesEnd("video", stream({ ticks: 49, timeBase: [1, 24] }), filmEnd),
      false,
    );
  });

  test("matches audio at the sample boundary of an exact film end", (): void => {
    const filmEnd: IAutoMovieDeliveryContentAudit.ITimestamp = {
      ticks: 30,
      timeBase: [1, 30],
    };
    assert.equal(
      deliveryMatchesEnd(
        "audio",
        stream({ ticks: 48_000, timeBase: [1, 48_000] }, 48_000),
        filmEnd,
      ),
      true,
    );
    assert.equal(
      deliveryMatchesEnd(
        "audio",
        stream({ ticks: 48_001, timeBase: [1, 48_000] }, 48_000),
        filmEnd,
      ),
      false,
    );
  });

  test("matches audio at either sample boundary around an inexact film end", (): void => {
    // 1/7 s is 6857 1/7 samples at 48 kHz.
    const filmEnd: IAutoMovieDeliveryContentAudit.ITimestamp = {
      ticks: 1,
      timeBase: [1, 7],
    };
    for (const [samples, expected] of [
      [6856, false],
      [6857, true],
      [6858, true],
      [6859, false],
    ] satisfies [number, boolean][])
      assert.equal(
        deliveryMatchesEnd(
          "audio",
          stream({ ticks: samples, timeBase: [1, 48_000] }, 48_000),
          filmEnd,
        ),
        expected,
        String(samples),
      );
  });

  test("refuses audio ending between samples or without a rate", (): void => {
    const filmEnd: IAutoMovieDeliveryContentAudit.ITimestamp = {
      ticks: 1,
      timeBase: [1, 1],
    };
    assert.equal(
      deliveryMatchesEnd(
        "audio",
        stream({ ticks: 96_001, timeBase: [1, 96_000] }, 48_000),
        filmEnd,
      ),
      false,
    );
    assert.equal(
      deliveryMatchesEnd("audio", stream({ ticks: 1, timeBase: [1, 1] }), filmEnd),
      false,
    );
    assert.equal(
      deliveryMatchesEnd("audio", stream({ ticks: 1, timeBase: [1, 1] }, 0), filmEnd),
      false,
    );
  });
});
