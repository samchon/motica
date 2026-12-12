import assert from "node:assert/strict";
import { describe, test } from "vitest";
import * as THREE from "three";

import { createRelativeDepthScratch } from "./createRelativeDepthScratch";
import { disposeRelativeDepthScratch } from "./disposeRelativeDepthScratch";
import { drawRelativeDepthPass } from "./drawRelativeDepthPass";
import type { IRelativeDepthScratch } from "./IRelativeDepthScratch";

interface IFakeRenderer {
  autoClear: boolean;
  toneMapping: THREE.ToneMapping;
  toneMappingExposure: number;
  target: THREE.WebGLRenderTarget | null;
  viewport: THREE.Vector4;
  scissor: THREE.Vector4;
  scissorTest: boolean;
  renders: [object, object][];
  gl: {
    SCISSOR_BOX: number;
    SCISSOR_TEST: number;
    getParameter: (name: number) => number[];
    isEnabled: (name: number) => boolean;
    getExtension: (name: string) => object | null;
  };
  hasFloat: boolean;
}

function fakeRenderer(): IFakeRenderer &
  Parameters<typeof drawRelativeDepthPass>[1] {
  const gl = {
    SCISSOR_BOX: 1,
    SCISSOR_TEST: 2,
    getParameter: (): number[] => [0, 0, 640, 360],
    isEnabled: (): boolean => false,
    getExtension: (name: string): object | null =>
      name === "EXT_color_buffer_float" && state.hasFloat ? {} : null,
  };
  const state: IFakeRenderer = {
    autoClear: true,
    toneMapping: THREE.NoToneMapping,
    toneMappingExposure: 1,
    target: null,
    viewport: new THREE.Vector4(0, 0, 640, 360),
    scissor: new THREE.Vector4(0, 0, 640, 360),
    scissorTest: false,
    renders: [],
    gl,
    hasFloat: true,
  };
  return Object.assign(state, {
    getContext: (): typeof gl => gl,
    getRenderTarget: (): THREE.WebGLRenderTarget | null => state.target,
    setRenderTarget: (target: THREE.WebGLRenderTarget | null): void => {
      state.target = target;
    },
    getActiveCubeFace: (): number => 0,
    getActiveMipmapLevel: (): number => 0,
    getViewport: (v: THREE.Vector4): THREE.Vector4 => v.copy(state.viewport),
    setViewport: (v: THREE.Vector4 | number, y?: number, w?: number, h?: number): void => {
      if (v instanceof THREE.Vector4) state.viewport.copy(v);
      else state.viewport.set(v as number, y ?? 0, w ?? 0, h ?? 0);
    },
    getScissor: (v: THREE.Vector4): THREE.Vector4 => v.copy(state.scissor),
    setScissor: (v: THREE.Vector4): void => {
      state.scissor.copy(v);
    },
    getScissorTest: (): boolean => state.scissorTest,
    setScissorTest: (test: boolean): void => {
      state.scissorTest = test;
    },
    getCurrentViewport: (v: THREE.Vector4): THREE.Vector4 => v.copy(state.viewport),
    resetState: (): void => {},
    render: (scene: object, camera: object): void => {
      state.renders.push([scene, camera]);
    },
  }) as never;
}

describe("drawRelativeDepthPass", (): void => {
  const scene: THREE.Scene = new THREE.Scene();
  const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera();

  test("refuses a context without float colour buffers", (): void => {
    const renderer = fakeRenderer();
    renderer.hasFloat = false;
    const scratch: IRelativeDepthScratch = createRelativeDepthScratch();
    assert.throws(
      (): void =>
        drawRelativeDepthPass(scratch, renderer, scene, camera, 640, 360),
      /EXT_color_buffer_float/u,
    );
    assert.equal(renderer.renders.length, 0);
  });

  test("renders inverse depth, reduces to one texel and composites to the canvas", (): void => {
    const renderer = fakeRenderer();
    const scratch: IRelativeDepthScratch = createRelativeDepthScratch();
    drawRelativeDepthPass(scratch, renderer, scene, camera, 640, 360);
    // 640x360 halves 320x180, 160x90, 80x45, 40x23, 20x12, 10x6, 5x3, 3x2, 2x1, 1x1.
    assert.deepEqual(
      scratch.mips.map((mip: THREE.WebGLRenderTarget): [number, number] => [mip.width, mip.height]),
      [
        [320, 180],
        [160, 90],
        [80, 45],
        [40, 23],
        [20, 12],
        [10, 6],
        [5, 3],
        [3, 2],
        [2, 1],
        [1, 1],
      ],
    );
    // Scene first, then one quad per mip, then the composite on the canvas.
    assert.equal(renderer.renders.length, 1 + scratch.mips.length + 1);
    assert.equal(renderer.renders[0]![0], scene);
    assert.equal(renderer.target, null);
    // Renderer state returns to what it was.
    assert.equal(renderer.autoClear, true);
    assert.deepEqual(renderer.viewport.toArray(), [0, 0, 640, 360]);
    // Subsequent mip levels carry min in R and max in G; the reducer reads both.
    assert.match(scratch.reduceMaterial!.fragmentShader, /\.rg\b/u);
    assert.match(scratch.reduceMaterial!.fragmentShader, /max\(hi,\s*s\.g\)/u);
  });

  test("rebuilds its targets when the raster size changes", (): void => {
    const renderer = fakeRenderer();
    const scratch: IRelativeDepthScratch = createRelativeDepthScratch();
    drawRelativeDepthPass(scratch, renderer, scene, camera, 640, 360);
    const first: THREE.WebGLRenderTarget = scratch.inverse!;
    drawRelativeDepthPass(scratch, renderer, scene, camera, 320, 180);
    assert.notEqual(scratch.inverse, first);
    assert.equal(scratch.inverse!.width, 320);
    assert.equal(scratch.mips.at(-1)!.width, 1);
  });

  test("refuses to draw through a disposed scratch", (): void => {
    const renderer = fakeRenderer();
    const scratch: IRelativeDepthScratch = createRelativeDepthScratch();
    disposeRelativeDepthScratch(scratch);
    assert.throws(
      (): void =>
        drawRelativeDepthPass(scratch, renderer, scene, camera, 640, 360),
      /disposed/u,
    );
  });
});
