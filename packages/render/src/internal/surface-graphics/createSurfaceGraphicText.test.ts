import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineTypography } from "@automovie/engine";
import type { IAutoMovieFont, IAutoMovieFontSegment, IAutoMovieSurfaceGraphicLayerText, IAutoMovieTessellation } from "@automovie/interface";
import * as THREE from "three";

import { createSurfaceGraphicText } from "./createSurfaceGraphicText";

function line(start: [number, number], end: [number, number]): IAutoMovieFontSegment {
  return { start, control: [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2], end };
}

/** One block glyph for "I", 500 units wide and 700 tall in a 1000-unit em. */
const font: IAutoMovieFont = {
  unitsPerEm: 1000,
  ascender: 800,
  descender: -200,
  lineGap: 0,
  glyphs: [
    {
      codePoint: 73,
      advance: 600,
      contours: [[line([0, 0], [0, 700]), line([0, 700], [500, 700]), line([500, 700], [500, 0]), line([500, 0], [0, 0])]],
    },
  ],
  kerning: [],
  fsType: null,
  names: { family: null, licenseDescription: null, licenseUrl: null },
};

const layer: IAutoMovieSurfaceGraphicLayerText = {
  kind: "text",
  text: "I",
  font: "block",
  size: 0.25,
  x: 0.25,
  y: 0.25,
  width: 0.5,
  height: 0.5,
  color: { r: 1, g: 1, b: 1, a: null, hex: null },
};

describe("createSurfaceGraphicText", (): void => {
  test("lands each laid-out glyph point at X = left + x and Z = bottom - y on the face", (): void => {
    const prepared: ReturnType<typeof createSurfaceGraphicText> =
      createSurfaceGraphicText(2, 1, layer, font, "$input.layer");
    assert.ok(prepared.success);
    const geometry: THREE.BufferGeometry = prepared.value;
    const laid: IAutoMovieTessellation = AutoMovieEngineTypography.buildTextGeometry({ font, text: "I", size: 0.25, box: { width: 1, height: 0.5 } });
    // left (0.25 - 0.5)·2 = -0.5; bottom (0.25 + 0.5 - 0.5)·1 = 0.25.
    const expected: number[] = [];
    for (let i: number = 0; i < laid.positions.length; i += 3) expected.push(-0.5 + laid.positions[i], 0, 0.25 - laid.positions[i + 1]);
    assert.ok(expected.length > 0);
    assert.deepEqual(Array.from(geometry.getAttribute("position").array), Array.from(new Float32Array(expected)));
    assert.deepEqual(Array.from(geometry.getIndex()?.array ?? []), Array.from(laid.indices));
    const normals: number[] = Array.from(geometry.getAttribute("normal").array);
    assert.ok(normals.every((value: number, k: number): boolean => value === (k % 3 === 1 ? 1 : 0)));
  });

  test("keeps the reading frame's winding, so every glyph triangle faces +Y", (): void => {
    const prepared: ReturnType<typeof createSurfaceGraphicText> =
      createSurfaceGraphicText(2, 1, layer, font, "$input.layer");
    assert.ok(prepared.success);
    const geometry: THREE.BufferGeometry = prepared.value;
    const position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute = geometry.getAttribute("position");
    const index: number[] = Array.from(geometry.getIndex()?.array ?? []);
    assert.ok(index.length > 0);
    for (let t: number = 0; t < index.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k: number): THREE.Vector3 => new THREE.Vector3().fromBufferAttribute(position, index[t + k]));
      assert.ok(new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).y > 0);
    }
  });

  test("propagates the engine's refusal of an unmapped code point", (): void => {
    const prepared: ReturnType<typeof createSurfaceGraphicText> =
      createSurfaceGraphicText(2, 1, { ...layer, text: "J" }, font, "$input.layer");
    assert.equal(prepared.success, false);
    assert.equal(prepared.value, null);
    assert.equal(prepared.errors[0]?.path, "$input.layer.text");
    assert.match(prepared.errors[0]!.reason, /maps no glyph to U\+004A/u);
  });
});
