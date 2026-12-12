import assert from "node:assert/strict";
import { describe, test } from "vitest";
import * as THREE from "three";

import { assertSceneShadowProfile } from "./assertSceneShadowProfile";

function scene(cast: boolean): THREE.Scene {
  const built: THREE.Scene = new THREE.Scene();
  const lamp: THREE.PointLight = new THREE.PointLight();
  lamp.name = "lamp";
  lamp.castShadow = cast;
  const group: THREE.Group = new THREE.Group();
  group.add(lamp);
  built.add(group, new THREE.SpotLight());
  return built;
}

describe("assertSceneShadowProfile", (): void => {
  test("refuses a nested point light that casts under VSM, naming it", (): void => {
    assert.throws((): void => assertSceneShadowProfile(scene(true), { enabled: true, type: "vsm" }), /Unsupported shadow profile: .*lamp/u);
  });

  test("admits the same light under PCF, without a cast, with shadows disabled or in a pass that draws no shadow map", (): void => {
    assertSceneShadowProfile(scene(true), { enabled: true, type: "pcf" });
    assertSceneShadowProfile(scene(false), { enabled: true, type: "vsm" });
    assertSceneShadowProfile(scene(true), { enabled: false, type: "vsm" });
    assertSceneShadowProfile(scene(true), null);
  });
});
