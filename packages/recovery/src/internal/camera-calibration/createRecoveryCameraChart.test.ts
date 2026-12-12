import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieRecoveryCameraChartCreation, IAutoMovieRecoveryCameraView } from "@automovie/interface";

import { assertRecoveryAdmissionFailure } from "../test/assertRecoveryAdmissionFailure";
import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoveryCameraChart } from "./createRecoveryCameraChart";

const view: IAutoMovieRecoveryCameraView = {
  id: "analytic skewed chart",
  sourceSha256: "0".repeat(64),
  pixelProvenance: "synthetic resident chart",
  width: 2,
  height: 2,
  rgb8: new Uint8Array(12),
  camera: {
    type: "pinhole",
    calibration: "supplied-intrinsics",
    distortion: "caller-corrected",
    focalPx: [4, 8],
    skewPx: 2,
    principalPointPx: [2, -1],
    uncertaintyPx: null,
  },
};

test("inverts a skewed pixel chart and keeps its exact one-pixel transverse increment", (): void => {
  const chart: IAutoMovieRecoveryCameraChartCreation.IResult = requireRecoveryValue(createRecoveryCameraChart(view));
  assert.deepEqual(chart.matrix, [4, 2, 2, 0, 8, -1, 0, 0, 1]);
  assert.deepEqual(chart.inverse, [1 / 4, -1 / 16, -9 / 16, 0, 1 / 8, 1 / 8, 0, 0, 1]);

  // At fixed pixel column, increasing the row by one moves y by 1/8.
  // The skew therefore moves x by -(2/4)(1/8).
  const [ , skewStep, , , heightStep] = chart.inverse;
  assert.deepEqual([skewStep, heightStep], [-1 / 16, 1 / 8]);
});

test("refuses a nonpositive focal axis and a principal point that loses unit increments", (): void => {
  for (const focalPx of [[0, 8], [4, -8]] as const)
    assertRecoveryAdmissionFailure(createRecoveryCameraChart({
      ...view,
      camera: { ...view.camera, focalPx: [...focalPx] },
    }), /calibration inverse is not representable/);
  assertRecoveryAdmissionFailure(createRecoveryCameraChart({
    ...view,
    camera: { ...view.camera, principalPointPx: [2 ** 60, 0] },
  }), /pixel-centre round trip loses image increments|distinct image-axis increments/);
});
