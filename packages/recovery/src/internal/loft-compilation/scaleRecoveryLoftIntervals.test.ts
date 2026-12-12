import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieEllipticLoftSpan,
  IAutoMoviePhysicalYInterval,
} from "@automovie/interface";

import { scaleRecoveryLoftIntervals } from "./scaleRecoveryLoftIntervals";

describe("scaleRecoveryLoftIntervals", (): void => {
  function span(interval: IAutoMoviePhysicalYInterval): IAutoMovieEllipticLoftSpan {
    return {
      interval,
      radiusX: [1, 1, 1, 1],
      radiusZ: [1, 1, 1, 1],
      centreX: [0, 0, 0, 0],
      centreZ: [0, 0, 0, 0],
    };
  }

  test("scales every span about the first span's lower anchor", (): void => {
    assert.deepEqual(
      scaleRecoveryLoftIntervals([span({ lowerY: 1, upperY: 3 }), span({ lowerY: 3, upperY: 4 })], 1.5),
      [
        { lowerY: 1, upperY: 4 },
        { lowerY: 4, upperY: 5.5 },
      ],
    );
  });

  test("refuses intervals that do not increase", (): void => {
    assert.throws(() => scaleRecoveryLoftIntervals([span({ lowerY: 3, upperY: 3 })], 1), /increasing Y endpoints/u);
    assert.throws(() => scaleRecoveryLoftIntervals([span({ lowerY: 3, upperY: 1 })], 1), /increasing Y endpoints/u);
  });
});
