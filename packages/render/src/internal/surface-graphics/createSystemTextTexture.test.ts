import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSurfaceGraphicLayerText } from "@automovie/interface";

import { createSystemTextTexture } from "./createSystemTextTexture";

/*
 * The canvas drawing path needs a browser OffscreenCanvas with a 2D context;
 * Node has none and the unit rules forbid installing a fake global, so only the
 * refusals that precede it are tested here.
 */
const layer: IAutoMovieSurfaceGraphicLayerText = {
  kind: "text",
  text: "Open",
  size: 0.125,
  x: 0,
  y: 0,
  width: 0.5,
  height: 0.5,
  color: { r: 1, g: 1, b: 1, a: null, hex: null },
};

describe("createSystemTextTexture", (): void => {
  test("refuses an empty box or line height before touching a canvas", (): void => {
    for (const [field, value] of [["width", 0], ["height", -1], ["lineHeight", 0]] as const) {
      const result: ReturnType<typeof createSystemTextTexture> =
        createSystemTextTexture(2, 1, { ...layer, [field]: value }, "$input.layer");
      assert.equal(result.success, false);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.path, `$input.layer.${field}`);
      assert.match(result.errors[0]!.reason, /positive, bounded box and font sizes/u);
    }
  });

  test("refuses a box past the bounded raster", (): void => {
    // 96 px per em of 0.125 m: a 2^20-pixel edge is 2^20 · 0.125 / 96 m.
    const result: ReturnType<typeof createSystemTextTexture> =
      createSystemTextTexture(2 ** 20, 1, { ...layer, width: 1 }, "$input.layer");
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.path, "$input.layer.width");
    assert.match(result.errors[0]!.reason, /positive, bounded/u);
  });

  test("refuses a host without OffscreenCanvas", { skip: typeof OffscreenCanvas !== "undefined" }, (): void => {
    assert.throws((): unknown => createSystemTextTexture(2, 1, layer, "$input.layer"), /requires a browser with OffscreenCanvas/u);
  });
});
