import assert from "node:assert/strict";
import { describe, test } from "vitest";
import * as THREE from "three";

import { readTransmissionTextureTarget } from "./readTransmissionTextureTarget";

describe("readTransmissionTextureTarget", (): void => {
  /** A 7 × 5 px viewport at half transmission resolution. */
  function renderer(extensions: readonly string[] = [], samples: number = 0) {
    return {
      getCurrentViewport: (target: THREE.Vector4): THREE.Vector4 => target.set(0, 0, 7, 5),
      transmissionResolutionScale: 0.5,
      capabilities: { samples },
      extensions: { has: (name: string): boolean => extensions.includes(name) },
    };
  }

  test("bounds the native factory's target from the renderer viewport", (): void => {
    assert.deepEqual(readTransmissionTextureTarget("view", "shot", renderer(), new THREE.PerspectiveCamera()), {
      owner: "view",
      transmissionScope: "shot",
      // 3.5 × 2.5 truncates to the physical 3 × 2.
      width: 3,
      height: 2,
      formats: ["rgba8"],
      mipmapped: true,
      samples: 4,
      depthBytesPerTexel: 4,
      depthTexture: false,
      faces: 1,
    });
  });

  test("uses half float when either colour-buffer extension is present", (): void => {
    for (const extension of ["EXT_color_buffer_half_float", "EXT_color_buffer_float"])
      assert.deepEqual(
        readTransmissionTextureTarget("view", "shot", renderer([extension]), new THREE.PerspectiveCamera()).formats,
        ["rgba16f"],
        extension,
      );
  });

  test("requests at least four samples and more when the renderer asks", (): void => {
    const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera();
    assert.equal(readTransmissionTextureTarget("view", "shot", renderer([], 2), camera).samples, 4);
    assert.equal(readTransmissionTextureTarget("view", "shot", renderer([], 8), camera).samples, 8);
  });

  test("takes an array member camera's own viewport over the renderer's", (): void => {
    const member = Object.assign(new THREE.PerspectiveCamera(), { viewport: new THREE.Vector4(1, 2, 12, 8) });
    const target = readTransmissionTextureTarget("view", "shot", renderer(), member);
    assert.deepEqual([target.width, target.height], [6, 4]);
  });
});
