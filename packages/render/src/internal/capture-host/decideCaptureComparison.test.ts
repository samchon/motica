import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieCaptureCellRecord,
  IAutoMovieInspectionCamera,
} from "@automovie/interface";

import { decideCaptureComparison } from "./decideCaptureComparison";

describe("decideCaptureComparison", (): void => {
  const METADATA: IAutoMovieCaptureCellRecord.ICellMetadata = {
    index: 0,
    name: "cell_0000",
    selection: { kind: "whole", parts: [] },
    time: { seconds: 0, frame: 0 },
    view: "film",
    pass: "beauty",
    label: null,
    sheet: "sheet_0000",
    row: 0,
    column: 0,
  };

  const CAMERA: IAutoMovieInspectionCamera = {
    view: "front",
    projection: "perspective",
    position: { x: 0, y: 1.5, z: 5 },
    target: { x: 0, y: 1, z: 0 },
    up: { x: 0, y: 1, z: 0 },
    fovDeg: 45,
    metresPerPixel: null,
    near: 0.1,
    far: 100,
  };

  /** A drawn row named `name` on `backend` through `camera`. */
  function drawn(
    name: string,
    backend: string | null,
    camera: string | null,
  ): IAutoMovieCaptureCellRecord {
    return {
      ...METADATA,
      name,
      success: true,
      file: `${name}.png`,
      hash: "h",
      fileSha256: "0".repeat(64),
      backend,
      camera,
      repeat: null,
      resolved: null,
    };
  }

  /** A row named `name` that failed with `cause`. */
  function failed(name: string, cause: string): IAutoMovieCaptureCellRecord {
    return { ...METADATA, name, success: false, cause };
  }

  test("measures a difference between rows drawn on one backend", (): void => {
    assert.deepEqual(
      decideCaptureComparison("r1", drawn("old", "webgl", null), drawn("new", "webgl", null), undefined),
      {
        state: "paired",
        mode: "difference",
        current: "new",
        earlier: "old",
        changed: 0,
        ratio: 0,
        maximum: 0,
        bounds: null,
        difference: null,
      },
    );
  });

  test("sets rows side by side when backends differ or are unstated", (): void => {
    for (const [old, now] of [
      ["webgl", "webgpu"],
      [null, null],
      ["webgl", null],
    ] satisfies [string | null, string | null][])
      assert.deepEqual(
        decideCaptureComparison("r1", drawn("old", old, null), drawn("new", now, null), undefined),
        { state: "paired", mode: "side-by-side", current: "new", earlier: "old" },
      );
  });

  test("pairs recorded cameras that resolve alike under different view texts", (): void => {
    assert.equal(
      decideCaptureComparison(
        "r1",
        drawn("old", "webgl", JSON.stringify(CAMERA)),
        drawn("new", "webgl", JSON.stringify({ ...CAMERA, view: "orbit:0,0" })),
        undefined,
      ).state,
      "paired",
    );
  });

  test("leaves rows unmatched with the first reason that applies", (): void => {
    assert.deepEqual(
      decideCaptureComparison("r1", drawn("old", "webgl", null), drawn("new", "webgl", null), "ambiguous"),
      { state: "unmatched", current: "new", earlier: "old", cause: "ambiguous" },
    );
    assert.deepEqual(
      decideCaptureComparison("r1", null, drawn("new", "webgl", null), undefined),
      { state: "unmatched", current: "new", earlier: null, cause: "round r1 has no such cell" },
    );
    assert.deepEqual(
      decideCaptureComparison("r1", drawn("old", "webgl", null), null, undefined),
      { state: "unmatched", current: null, earlier: "old", cause: "this capture has no such cell" },
    );
    assert.deepEqual(
      decideCaptureComparison("r1", failed("old", "timeout"), failed("new", "crash"), undefined),
      {
        state: "unmatched",
        current: "new",
        earlier: "old",
        cause: "round r1 did not draw it: timeout",
      },
    );
    assert.deepEqual(
      decideCaptureComparison("r1", drawn("old", "webgl", null), failed("new", "crash"), undefined),
      {
        state: "unmatched",
        current: "new",
        earlier: "old",
        cause: "this capture did not draw it: crash",
      },
    );
    assert.deepEqual(
      decideCaptureComparison("r1", drawn("old", "webgl", "top"), drawn("new", "webgl", "side"), undefined),
      {
        state: "unmatched",
        current: "new",
        earlier: "old",
        cause: "the resolved cameras differ: top in round r1 against side",
      },
    );
  });
});
