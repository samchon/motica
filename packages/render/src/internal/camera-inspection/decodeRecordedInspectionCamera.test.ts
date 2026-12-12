import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieInspectionCamera, IAutoMovieInspectionCameraRecordError } from "@automovie/interface";

import { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";

const IDENTITY: number[] = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

const PERSPECTIVE: IAutoMovieInspectionCamera = {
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

function decode(value: unknown): ReturnType<typeof AutoMovieRenderInspectionCamera.decodeRecorded> {
  return AutoMovieRenderInspectionCamera.decodeRecorded(JSON.stringify(value));
}

function paths(value: unknown): readonly string[] {
  const result: ReturnType<typeof decode> = decode(value);
  if (result.success) assert.fail("The malformed record decoded successfully");
  assert.equal("value" in result, false);
  return result.errors.map(({ path }) => path);
}

describe("decodeRecordedInspectionCamera", (): void => {
  test("decodes a perspective camera and an orthographic camera with a projection identity", (): void => {
    assert.deepEqual(decode(PERSPECTIVE), { success: true, value: PERSPECTIVE });
    const orthographic: IAutoMovieInspectionCamera = {
      ...PERSPECTIVE,
      projection: "orthographic",
      fovDeg: null,
      metresPerPixel: 0.01,
      projectionIdentity: { width: 640, height: 360, worldToView: IDENTITY, viewToClip: IDENTITY, layers: 1 },
    };
    assert.deepEqual(decode(orthographic), { success: true, value: orthographic });
  });

  test("refuses text that is not JSON or not an object", (): void => {
    const notJson: ReturnType<typeof decode> = AutoMovieRenderInspectionCamera.decodeRecorded("{");
    if (notJson.success) assert.fail("Incomplete JSON decoded successfully");
    assert.equal(notJson.value, null);
    const error: IAutoMovieInspectionCameraRecordError | undefined = notJson.errors[0];
    assert.equal(notJson.errors.length, 1);
    assert.equal(error?.path, "$input");
    assert.equal(error?.value, "{");
    assert.match(error?.reason ?? "", /^The recorded camera is not JSON: /u);
    for (const value of [null, [], 3, "camera"]) assert.deepEqual(paths(value), ["$input"]);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Covers independent pose, clip, lens, identity and extra-field errors in one record.
   * @evidence contracts/development/testing.md#behavioral-verification Decodes the malformed external record through the public camera operation.
   * @evidence contracts/development/testing.md#independent-expectations Exact paths identify every deliberately corrupted field. The structured finding retains the original position and a repair.
   */
  test("accumulates independent errors from the same record", (): void => {
    const position: object = { x: 0, y: 0 };
    const result: ReturnType<typeof decode> = decode({
      ...PERSPECTIVE, position, near: "close", fovDeg: null, metresPerPixel: 1,
      projectionIdentity: null, zoom: 2, roll: 0,
    });
    if (result.success) assert.fail("Independent invalid fields were admitted");
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map(({ path }) => path), [
      "$input.position", "$input.near", "$input.projectionIdentity", "$input.fovDeg",
      "$input.metresPerPixel", '$input["zoom"]', '$input["roll"]',
    ]);
    assert.deepEqual(result.errors[0], {
      domain: "inspection", kind: "camera-record", severity: "error", path: "$input.position",
      value: position, expected: "an XYZ position in metres",
      reason: "The recorded camera requires an XYZ position in metres at $input.position.",
      fix: "Regenerate the camera record with automovie capture.",
    });
  });

  test("refuses a missing view, a malformed pose vector or a missing clip distance", (): void => {
    const cases: readonly (readonly [keyof IAutoMovieInspectionCamera, unknown])[] = [
      ["view", 1],
      ["position", { x: 0, y: 0 }],
      ["target", { x: 0, y: 0, z: 0, w: 1 }],
      ["up", null],
      ["near", "0.1"],
      ["far", undefined],
    ];
    for (const [field, badValue] of cases)
      assert.deepEqual(paths({ ...PERSPECTIVE, [field]: badValue }), [`$input.${field}`]);
  });

  test("refuses a projection paired with the other projection's lens setting", (): void => {
    assert.deepEqual(paths({ ...PERSPECTIVE, metresPerPixel: 0.01 }), ["$input.metresPerPixel"]);
    assert.deepEqual(paths({ ...PERSPECTIVE, fovDeg: null }), ["$input.fovDeg"]);
    assert.deepEqual(paths({ ...PERSPECTIVE, projection: "orthographic" }), ["$input.fovDeg", "$input.metresPerPixel"]);
    assert.deepEqual(paths({ ...PERSPECTIVE, projection: "fisheye" }), ["$input.projection"]);
  });

  test("refuses a projection identity with a short matrix, a stray member or a missing layer mask", (): void => {
    const identity = { width: 640, height: 360, worldToView: IDENTITY, viewToClip: IDENTITY, layers: 1 };
    for (const broken of [
      { ...identity, viewToClip: IDENTITY.slice(1) },
      { ...identity, worldToView: [...IDENTITY.slice(1), "1"] },
      { ...identity, depth: 24 },
      { width: 640, height: 360, worldToView: IDENTITY, viewToClip: IDENTITY },
      null,
    ])
      assert.deepEqual(paths({ ...PERSPECTIVE, projectionIdentity: broken }), ["$input.projectionIdentity"]);
  });
});
