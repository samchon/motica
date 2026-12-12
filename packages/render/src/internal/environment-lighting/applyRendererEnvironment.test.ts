import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSceneEnvironment } from "@automovie/interface";
import * as THREE from "three";

import { applyRendererEnvironment } from "./applyRendererEnvironment";

type Renderer = Pick<THREE.WebGLRenderer, "shadowMap" | "toneMapping" | "toneMappingExposure">;

function renderer(): Renderer {
  return {
    toneMapping: THREE.LinearToneMapping,
    toneMappingExposure: 2,
    shadowMap: { enabled: true, type: THREE.BasicShadowMap, autoUpdate: true, needsUpdate: false, render: (): void => {} },
  };
}

const state = (target: Renderer): [THREE.ToneMapping, number, boolean, THREE.ShadowMapType] => [
  target.toneMapping,
  target.toneMappingExposure,
  target.shadowMap.enabled,
  target.shadowMap.type,
];

const environment: IAutoMovieSceneEnvironment = {
  image: null,
  background: null,
  intensity: 1,
  rotationDeg: 0,
  exposure: 0.5,
  toneMapping: "acesFilmic",
  shadows: { enabled: true, type: "vsm" },
};

describe("applyRendererEnvironment", (): void => {
  test("applies the environment's curve, exposure and shadow filter to the beauty pass and restores the prior state", (): void => {
    const target: Renderer = renderer();
    const handle = applyRendererEnvironment(target, environment, "beauty");
    assert.deepEqual(state(target), [THREE.ACESFilmicToneMapping, 0.5, true, THREE.VSMShadowMap]);
    handle.restore();
    assert.deepEqual(state(target), [THREE.LinearToneMapping, 2, true, THREE.BasicShadowMap]);
    applyRendererEnvironment(target, { ...environment, toneMapping: "neutral", shadows: { enabled: false, type: "pcf" } }, "beauty");
    assert.deepEqual(state(target), [THREE.NeutralToneMapping, 0.5, false, THREE.PCFShadowMap]);
  });

  test("draws guide passes untoned, at unit exposure and without shadows, keeping the filter type", (): void => {
    const target: Renderer = renderer();
    applyRendererEnvironment(target, environment, "depth");
    assert.deepEqual(state(target), [THREE.NoToneMapping, 1, false, THREE.BasicShadowMap]);
  });

  test("draws a beauty pass without an environment at the delivery curve, unit exposure and no shadow map, and restores once", (): void => {
    const target: Renderer = renderer();
    const handle = applyRendererEnvironment(target, null, "beauty", "agx");
    assert.deepEqual(state(target), [THREE.AgXToneMapping, 1, false, THREE.BasicShadowMap]);
    handle.restore();
    assert.deepEqual(state(target), state(renderer()));
    target.toneMapping = THREE.CineonToneMapping;
    handle.restore();
    assert.equal(target.toneMapping, THREE.CineonToneMapping);
    const undelivered: Renderer = renderer();
    applyRendererEnvironment(undelivered, undefined, "beauty");
    assert.deepEqual(state(undelivered), [THREE.NoToneMapping, 1, false, THREE.BasicShadowMap]);
  });
});
