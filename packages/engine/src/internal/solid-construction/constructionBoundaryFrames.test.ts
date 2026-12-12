import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { readMissingGeometryRefusal } from "../test/engine/geometry/readMissingGeometryRefusal";
import type { IAutoMovieLoftChain, IAutoMovieLoftSectionFrame } from "@automovie/interface";


import { constructionBoundaryFrames } from "./constructionBoundaryFrames";

describe("constructionBoundaryFrames", () => {
  const frame: IAutoMovieLoftSectionFrame = { origin: [0, 10, 0], u: [1, 0, 0], v: [0, 0, 1] };
  const slope: IAutoMovieLoftSectionFrame = { origin: [0, 1, 0], u: [0, 0, 0], v: [0, 0, 0] };
  const bend: IAutoMovieLoftSectionFrame = { origin: [0, 0, 0], u: [0, 0, 0], v: [0, 0, 0] };
  const layer = (extra: Partial<IAutoMovieLoftChain.ILayer> = {}): IAutoMovieLoftChain.ILayer => ({
    y: 10,
    coefficients: [],
    slopes: [],
    frame,
    frameSlopes: slope,
    frameCurvatures: bend,
    ...extra,
  });

  test("reads the layer's frame with its two derivatives", () => {
    assert.deepEqual(constructionBoundaryFrames(layer()), { success: true, value: [frame, slope, bend] });
  });

  test("refuses a layer without the complete frame jet", () => {
    assert.equal(
      readMissingGeometryRefusal(constructionBoundaryFrames({ ...layer(), frameCurvatures: undefined })),
      "A shared native end needs actual complete frame2.",
    );
  });
});
