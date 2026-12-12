import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieDeliveryContentAudit } from "@automovie/interface";

import { deliveryReferenceWindows } from "./deliveryReferenceWindows";

describe("deliveryReferenceWindows", (): void => {
  /** A whole-second timestamp. */
  function at(seconds: number): IAutoMovieDeliveryContentAudit.ITimestamp {
    return { ticks: seconds, timeBase: [1, 1] };
  }

  const FILM_END: IAutoMovieDeliveryContentAudit.ITimestamp = at(4);

  /** A video reference covering four seconds with the given observations. */
  function reference(
    observations: IAutoMovieDeliveryContentAudit.IObservation[],
  ): IAutoMovieDeliveryContentAudit.IDecodedStream {
    return {
      success: true,
      index: 0,
      start: at(0),
      end: at(4),
      continuous: true,
      observations,
    };
  }

  test("indexes the reference's own intervals, an open one running to its end", (): void => {
    assert.deepEqual(
      deliveryReferenceWindows(
        "video",
        reference([
          { detector: "black", start: at(0), end: at(1) },
          { detector: "frozen", start: at(3), end: null },
        ]),
        FILM_END,
      ),
      {
        black: [{ start: at(0), end: at(1) }],
        frozen: [{ start: at(3), end: at(4) }],
        silence: [],
      },
    );
  });

  test("returns null without a complete decoded reference", (): void => {
    assert.equal(deliveryReferenceWindows("video", undefined, FILM_END), null);
    assert.equal(
      deliveryReferenceWindows(
        "video",
        { ...reference([]), continuous: false },
        FILM_END,
      ),
      null,
    );
  });

  test("returns null when an observation does not belong to the medium or stream", (): void => {
    for (const observation of [
      { detector: "silence", start: at(0), end: at(1) },
      { detector: "black", start: at(2), end: at(1) },
      { detector: "black", start: at(3), end: at(5) },
      { detector: "black", start: { ticks: -1, timeBase: [1, 1] }, end: at(1) },
    ] satisfies IAutoMovieDeliveryContentAudit.IObservation[])
      assert.equal(
        deliveryReferenceWindows("video", reference([observation]), FILM_END),
        null,
      );
  });
});
