import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryCameraChartCreation, IAutoMovieRecoveryCameraMapInput } from "@automovie/interface";

import { createRecoveryMapInput } from "../test/recovery/createRecoveryMapInput";
import { assertRecoveryAdmissionFailure } from "../test/assertRecoveryAdmissionFailure";
import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { admitRecoveryCameraMap } from "./admitRecoveryCameraMap";

describe("admitRecoveryCameraMap", (): void => {
  // Three 2 x 3 views of six pixels each.
  function input(): IAutoMovieRecoveryCameraMapInput {
    const base: IAutoMovieRecoveryCameraMapInput = createRecoveryMapInput(2, 3);
    return {
      ...base,
      seedBudget: { ...base.seedBudget, maxPixels: 12 },
      budget: { ...base.budget, maxPixels: 18 },
    };
  }

  test("returns one chart per view in source order", (): void => {
    const source: IAutoMovieRecoveryCameraMapInput = input();
    assert.deepEqual(
      requireRecoveryValue(admitRecoveryCameraMap(source)).map((chart: IAutoMovieRecoveryCameraChartCreation.IResult): number => chart.matrix[4]),
      source.views.map((view) => view.camera.focalPx[1]),
    );
  });

  test("requires exactly three views", (): void => {
    const source: IAutoMovieRecoveryCameraMapInput = input();
    for (const views of [source.views.slice(0, 2), [...source.views, { ...source.views[0], id: "view-3" }]])
      assertRecoveryAdmissionFailure(admitRecoveryCameraMap({ ...source, views }), /three-view map is required/u, `${views.length} views`);
  });

  test("bounds the seed pair by the seed budget and all views by the map budget", (): void => {
    const source: IAutoMovieRecoveryCameraMapInput = input();
    assertRecoveryAdmissionFailure(admitRecoveryCameraMap({ ...source, seedBudget: { ...source.seedBudget, maxPixels: 11 } }),
      /seed pixels exceed/u,
    );
    assertRecoveryAdmissionFailure(admitRecoveryCameraMap({ ...source, budget: { ...source.budget, maxPixels: 17 } }), /aggregate pixels exceed/u);
  });

  test("admits the seed controls before the map controls", (): void => {
    const source: IAutoMovieRecoveryCameraMapInput = input();
    assertRecoveryAdmissionFailure(admitRecoveryCameraMap({
          ...source,
          seedPolicy: { ...source.seedPolicy, minimumInliers: 7 },
          policy: { ...source.policy, lossScalePx: 0 },
        }),
      /invalid seed policy/u,
    );
    assertRecoveryAdmissionFailure(admitRecoveryCameraMap({ ...source, policy: { ...source.policy, lossScalePx: 0 } }), /invalid map policy/u);
  });
});
