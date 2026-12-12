import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRenderTextureTarget } from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderShadowTextureHost } from "../../scene/IAutoMovieRenderShadowTextureHost";
import { readSceneShadowTextureTargets } from "./readSceneShadowTextureTargets";

function host(enabled: boolean, type: THREE.ShadowMapType, maxTextureSize: number = 4096): IAutoMovieRenderShadowTextureHost {
  return { shadowMap: { enabled, type }, capabilities: { maxTextureSize } };
}

function caster(size: number): THREE.SpotLight {
  const spot: THREE.SpotLight = new THREE.SpotLight();
  spot.castShadow = true;
  spot.shadow.mapSize.set(size, size);
  return spot;
}

const roles = (rows: readonly IAutoMovieRenderTextureTarget[]): string[] =>
  rows.map((row: IAutoMovieRenderTextureTarget): string => `${row.shadow?.light}:${row.shadow?.role}:${row.owner.endsWith('"retained"]') ? "retained" : "planned"}`);

describe("readSceneShadowTextureTargets", (): void => {
  test("plans a caster's PCF map before it is drawn, and nothing for lights without a shadow", (): void => {
    const lights: Map<string, THREE.Light> = new Map<string, THREE.Light>([
      ["key", caster(256)],
      ["fill", new THREE.SpotLight()],
      ["sky", new THREE.AmbientLight()],
      ["panel", new THREE.RectAreaLight()],
    ]);
    const rows: IAutoMovieRenderTextureTarget[] = readSceneShadowTextureTargets("film", host(true, THREE.PCFShadowMap), lights);
    assert.deepEqual(roles(rows), ["key:map:planned"]);
    assert.deepEqual([rows[0].width, rows[0].height, rows[0].formats[0]], [256, 256, "rgba8"]);
  });

  test("plans the VSM map and its blur target, and follows the effective policy, a null one drawing none, over the renderer's state", (): void => {
    const lights: Map<string, THREE.Light> = new Map<string, THREE.Light>([["key", caster(128)]]);
    assert.deepEqual(roles(readSceneShadowTextureTargets("film", host(true, THREE.VSMShadowMap), lights)), ["key:map:planned", "key:blur:planned"]);
    assert.deepEqual(roles(readSceneShadowTextureTargets("film", host(false, THREE.PCFShadowMap), lights, { enabled: true, type: "vsm" })), [
      "key:map:planned",
      "key:blur:planned",
    ]);
    assert.deepEqual(readSceneShadowTextureTargets("film", host(true, THREE.PCFShadowMap), lights, { enabled: false, type: "pcf" }), []);
    assert.deepEqual(readSceneShadowTextureTargets("film", host(true, THREE.VSMShadowMap), lights, null), []);
  });

  test("lists a retained target even with shadows off, and plans a replacement only when its profile differs", (): void => {
    const key: THREE.SpotLight = caster(256);
    key.shadow.map = new THREE.WebGLRenderTarget(128, 128);
    key.shadow.map.depthTexture = new THREE.DepthTexture(128, 128);
    const lights: Map<string, THREE.Light> = new Map<string, THREE.Light>([["key", key]]);
    const off: IAutoMovieRenderTextureTarget[] = readSceneShadowTextureTargets("film", host(false, THREE.PCFShadowMap), lights);
    assert.deepEqual(roles(off), ["key:map:retained"]);
    assert.deepEqual([off[0].width, off[0].height], [128, 128]);
    assert.deepEqual(off[0].shadow, { scope: "film", light: "key", role: "map" });
    assert.deepEqual(roles(readSceneShadowTextureTargets("film", host(true, THREE.PCFShadowMap), lights)), ["key:map:retained", "key:map:planned"]);
  });

  test("refuses a point light casting a VSM shadow, and an unfinished retirement", (): void => {
    const lamp: THREE.PointLight = new THREE.PointLight();
    lamp.castShadow = true;
    const lights: Map<string, THREE.Light> = new Map<string, THREE.Light>([["lamp", lamp]]);
    assert.throws((): unknown => readSceneShadowTextureTargets("film", host(true, THREE.VSMShadowMap), lights), /Unsupported shadow profile/u);
    const retiring: IAutoMovieRenderShadowTextureHost = host(true, THREE.PCFShadowMap);
    const earlier: Error = new Error("still retiring");
    retiring.autoMovieShadowRetirement = { scene: undefined, resources: [], nativeDepth: [], error: earlier };
    assert.throws((): unknown => readSceneShadowTextureTargets("film", retiring, new Map()), (error: unknown): boolean => error === earlier);
  });

  test("clamps a planned point cube to the host's texture limit", (): void => {
    const lamp: THREE.PointLight = new THREE.PointLight();
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(2048, 2048);
    const [row]: IAutoMovieRenderTextureTarget[] = readSceneShadowTextureTargets(
      "film",
      host(true, THREE.PCFShadowMap, 1024),
      new Map<string, THREE.Light>([["lamp", lamp]]),
    );
    assert.deepEqual([row.width, row.height, row.faces], [1024, 1024, 6]);
  });
});
