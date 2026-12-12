import assert from "node:assert/strict";
import { describe, test } from "vitest";
import * as THREE from "three";

import { readSceneRenderTarget } from "./readSceneRenderTarget";

describe("readSceneRenderTarget", (): void => {
  test("reports every colour attachment, mips, samples and the default depth bound", (): void => {
    const target = new THREE.WebGLRenderTarget(4, 4, { count: 2, samples: 4, generateMipmaps: true });
    target.textures[1]!.type = THREE.HalfFloatType;
    assert.deepEqual(readSceneRenderTarget("view", target, "shot"), {
      owner: "view",
      transmissionScope: "shot",
      width: 4,
      height: 4,
      formats: ["rgba8", "rgba16f"],
      mipmapped: true,
      samples: 4,
      // A depth buffer without a texture is bounded by D24/D24S8.
      depthBytesPerTexel: 4,
      depthTexture: false,
      faces: 1,
    });
    target.dispose();
  });

  test("truncates fractional extents to the native pixel population", (): void => {
    const target = new THREE.WebGLRenderTarget(4.5, 3.75);
    const read = readSceneRenderTarget("view", target);
    assert.deepEqual([read.width, read.height], [4, 3]);
    target.dispose();
  });

  test("bounds a custom depth texture by its format, type and stencil", (): void => {
    type Row = readonly [string, THREE.TextureDataType, THREE.DepthTexturePixelFormat, boolean, number | null];
    const rows: readonly Row[] = [
      ["short", THREE.UnsignedShortType, THREE.DepthFormat, false, 2],
      ["short + stencil buffer", THREE.UnsignedShortType, THREE.DepthFormat, true, 4],
      ["short depth-stencil", THREE.UnsignedShortType, THREE.DepthStencilFormat, false, 4],
      ["uint", THREE.UnsignedIntType, THREE.DepthFormat, false, 4],
      ["uint 24/8", THREE.UnsignedInt248Type, THREE.DepthStencilFormat, false, 4],
      ["float", THREE.FloatType, THREE.DepthFormat, false, 4],
      ["float + stencil buffer", THREE.FloatType, THREE.DepthFormat, true, 8],
      ["float depth-stencil", THREE.FloatType, THREE.DepthStencilFormat, false, 8],
      ["signed int", THREE.IntType, THREE.DepthFormat, false, null],
    ];
    for (const [name, type, format, stencilBuffer, bytes] of rows) {
      const target = new THREE.WebGLRenderTarget(4, 4, { stencilBuffer });
      target.depthTexture = new THREE.DepthTexture(4, 4, type);
      target.depthTexture.format = format;
      const read = readSceneRenderTarget("view", target);
      assert.equal(read.depthBytesPerTexel, bytes, name);
      assert.equal(read.depthTexture, true, name);
      target.dispose();
    }
    const flat = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    flat.depthTexture = new THREE.DepthTexture(4, 4);
    assert.deepEqual(
      [readSceneRenderTarget("flat", flat).depthBytesPerTexel, readSceneRenderTarget("flat", flat).depthTexture],
      [0, false],
    );
  });

  test("counts an explicit mip chain only when generation is off", (): void => {
    const target = new THREE.WebGLRenderTarget(4, 4, { generateMipmaps: false });
    assert.equal(readSceneRenderTarget("view", target).mipmapped, false);
    target.texture.mipmaps = [
      { width: 4, height: 4, data: new Uint8Array(64) },
      { width: 2, height: 2, data: new Uint8Array(16) },
    ];
    assert.equal(readSceneRenderTarget("view", target).mipmapped, true);
  });

  test("keeps a cube's six faces and leaves layered or volume targets unformatted", (): void => {
    const cube = new THREE.WebGLCubeRenderTarget(4);
    const read = readSceneRenderTarget("cube", cube);
    assert.deepEqual([read.formats, read.faces], [["rgba8"], 6]);
    const volume = new THREE.WebGLRenderTarget(4, 4, { count: 2 });
    volume.depth = 2;
    assert.deepEqual(readSceneRenderTarget("volume", volume).formats, [undefined, undefined]);
    for (const layered of [
      new THREE.DataArrayTexture(new Uint8Array(64), 4, 4, 1),
      new THREE.Data3DTexture(new Uint8Array(64), 4, 4, 1),
    ]) {
      const target = new THREE.WebGLRenderTarget(4, 4);
      target.texture = layered;
      assert.deepEqual(readSceneRenderTarget("layered", target).formats, [undefined]);
      assert.equal(readSceneRenderTarget("layered", target).faces, 1);
    }
  });
});
