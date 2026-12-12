import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSceneEnvironment } from "@automovie/interface";

import { createCompiledShotSourceFixture } from "../test/render/createCompiledShotSourceFixture";
import { renderTargetSettingsOfShot } from "./renderTargetSettingsOfShot";

function environment(shadows: IAutoMovieSceneEnvironment["shadows"]): IAutoMovieSceneEnvironment {
  return {
    image: null,
    background: null,
    intensity: 1,
    rotationDeg: 0,
    exposure: 1.75,
    toneMapping: "agx",
    shadows,
  };
}

describe("renderTargetSettingsOfShot", (): void => {
  test("projects delivery tone mapping, unit exposure and no shadows without an environment", (): void => {
    assert.deepEqual(
      renderTargetSettingsOfShot({
        compiled: createCompiledShotSourceFixture(null),
        width: 1920,
        height: 1080,
        pixelRatio: 2,
        delivery: "neutral",
      }),
      { width: 1920, height: 1080, pixelRatio: 2, shadows: false, shadowType: "none", toneMapping: "neutral", exposure: 1 },
    );
  });

  test("takes the environment's curve, exposure and enabled shadow type", (): void => {
    assert.deepEqual(
      renderTargetSettingsOfShot({
        compiled: createCompiledShotSourceFixture(environment({ enabled: true, type: "vsm" })),
        width: 640,
        height: 360,
        pixelRatio: 1,
        delivery: "neutral",
      }),
      { width: 640, height: 360, pixelRatio: 1, shadows: true, shadowType: "vsm", toneMapping: "agx", exposure: 1.75 },
    );
  });

  test("reports shadow type none exactly when the policy disables shadows", (): void => {
    const settings = renderTargetSettingsOfShot({
      compiled: createCompiledShotSourceFixture(environment({ enabled: false, type: "pcf" })),
      width: 2,
      height: 2,
      pixelRatio: 1,
      delivery: "none",
    });
    assert.deepEqual([settings.shadows, settings.shadowType, settings.toneMapping], [false, "none", "agx"]);
  });
});
