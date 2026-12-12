import { AutoMovieEngineRenderTarget } from "../../../render/AutoMovieEngineRenderTarget";

/** Seal the fixed renderer and raster settings used by budget scenarios. */
export function renderBudgetTargetFixture() {
  return AutoMovieEngineRenderTarget.sealAutoMovieRenderTarget({
    renderer: { api: "webgl2", vendor: "test", device: "swiftshader" },
    settings: {
      width: 1280,
      height: 720,
      pixelRatio: 1,
      shadows: true,
      shadowType: "pcf",
      toneMapping: "acesFilmic",
      exposure: 1,
    },
    assets: [
      { path: "textures/stone.png", digest: `sha256:${"a".repeat(64)}` },
    ],
    textureDigest: `sha256:${"b".repeat(64)}`,
  });
}
