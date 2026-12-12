import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryCameraMapInput, IAutoMovieRecoveryCameraView } from "@automovie/interface";

import { createRecoveryMapInput } from "../test/recovery/createRecoveryMapInput";
import type { IRecoveryCameraViewSet } from "./IRecoveryCameraViewSet";
import { assertRecoveryAdmissionFailure } from "../test/assertRecoveryAdmissionFailure";
import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { prepareRecoveryCameraViewSet } from "./prepareRecoveryCameraViewSet";

describe("prepareRecoveryCameraViewSet", (): void => {
  // Three 2 x 3 views of six pixels each.
  function input(): IAutoMovieRecoveryCameraMapInput {
    return createRecoveryMapInput(2, 3);
  }

  test("counts every admitted pixel and builds one chart per view in source order", (): void => {
    const source: IAutoMovieRecoveryCameraMapInput = input();
    const result: IRecoveryCameraViewSet = requireRecoveryValue(prepareRecoveryCameraViewSet(source, 18, 12));
    assert.equal(result.pixels, 18);
    assert.deepEqual(
      result.charts.map((chart) => [chart.matrix[0], chart.matrix[1], chart.matrix[2]]),
      source.views.map((view: IAutoMovieRecoveryCameraView) => [view.camera.focalPx[0], view.camera.skewPx, view.camera.principalPointPx[0]]),
    );
  });

  test("admits both pixel bounds inclusively and checks the seed bound on the second view", (): void => {
    assertRecoveryAdmissionFailure(prepareRecoveryCameraViewSet(input(), 17, 12), /aggregate pixels exceed/u, "aggregate");
    assertRecoveryAdmissionFailure(prepareRecoveryCameraViewSet(input(), 18, 11), /seed pixels exceed/u, "seed pair");
    // The seed bound covers only the first two views.
    assert.equal(requireRecoveryValue(prepareRecoveryCameraViewSet(input(), 18, 12)).pixels, 18);
    assertRecoveryAdmissionFailure(prepareRecoveryCameraViewSet(input(), 5, 100), /aggregate pixels exceed/u, "first view alone");
  });

  test("refuses a blank scene identity and every invalid view", (): void => {
    assertRecoveryAdmissionFailure(prepareRecoveryCameraViewSet({ ...input(), objectId: "  " }, 18, 12), /scene identity/u);
    const views: IAutoMovieRecoveryCameraView[] = input().views;
    const variants: readonly [string, IAutoMovieRecoveryCameraView][] = [
      ["a duplicate ID", { ...views[1], id: views[0].id }],
      ["a blank ID", { ...views[1], id: " " }],
      ["blank provenance", { ...views[1], pixelProvenance: "" }],
      ["short RGB8 bytes", { ...views[1], rgb8: new Uint8Array(17) }],
      ["a zero width", { ...views[1], width: 0, rgb8: new Uint8Array(0) }],
      ["a zero focal length", { ...views[1], camera: { ...views[1].camera, focalPx: [700, 0] } }],
      ["a negative uncertainty", { ...views[1], camera: { ...views[1].camera, uncertaintyPx: -1 } }],
    ];
    for (const [label, view] of variants)
      assertRecoveryAdmissionFailure(prepareRecoveryCameraViewSet({ ...input(), views: [views[0], view, views[2]] }, 18, 12),
        /view 1 requires a unique ID/u,
        label,
      );
  });
});
