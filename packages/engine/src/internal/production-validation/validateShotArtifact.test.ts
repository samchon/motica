import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieScene, IAutoMovieShot } from "@automovie/interface";

import { validateShotArtifact } from "./validateShotArtifact";

const IDENTITY_TRANSFORM = {
  translation: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

const SCENE: IAutoMovieScene = {
  id: "bar",
  name: "Bar",
  nodes: [{ id: "ada", model: "human", transform: IDENTITY_TRANSFORM, motion: null, pose: null }],
  cameras: [
    {
      id: "hero",
      transform: IDENTITY_TRANSFORM,
      fovY: 45,
      near: 0.1,
      far: 100,
      depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 0.05 },
    },
  ],
  lights: [],
};

const VALID_SHOT: IAutoMovieShot = {
  id: "shot-1",
  name: null,
  scene: "bar",
  camera: "hero",
  cameraMotion: null,
  performances: [{ node: "ada", motion: "walk", startOffset: 0.5 }],
  objectMotions: [],
  duration: 4,
};

describe("validateShotArtifact", (): void => {
  test("admits a structurally consistent shot against its staged scene and motion table", (): void => {
    assert.deepEqual(
      validateShotArtifact(VALID_SHOT, SCENE, new Set(["walk"])),
      { success: true, value: null },
    );
  });

  test("refuses mismatched scene/camera ids, nonpositive duration, duplicate or unknown performance nodes, and missing motions", (): void => {
    const invalid = validateShotArtifact(
      {
        ...VALID_SHOT,
        scene: "street",
        camera: "missing-cam",
        duration: 0,
        performances: [
          { node: "ada", motion: "unknown-clip", startOffset: 2 },
          { node: "ada", motion: null, startOffset: 0 },
          { node: "ghost", motion: null, startOffset: 0 },
        ],
      },
      SCENE,
      new Set(["walk"]),
    );
    assert.equal(invalid.success, false);
    if (invalid.success) return;

    const paths = invalid.errors.map((v) => v.path);
    assert.ok(paths.includes("$input.scene"));
    assert.ok(paths.includes("$input.camera"));
    assert.ok(paths.includes("$input.duration"));
    assert.ok(paths.includes("$input.performances[1].node"));
    assert.ok(paths.includes("$input.performances[2].node"));
    assert.ok(paths.includes("$input.performances[0].motion"));
  });
});
