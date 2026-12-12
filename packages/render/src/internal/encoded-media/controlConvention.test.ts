import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSemanticMask } from "@automovie/interface";

import { controlConvention } from "./controlConvention";

describe("controlConvention", (): void => {
  test("records the encoding each guide pass is drawn with", (): void => {
    assert.deepEqual(
      [
        controlConvention("depth", null),
        controlConvention("normal", null),
        controlConvention("outline", null),
        controlConvention("pose", null),
        controlConvention("albedo", null),
        controlConvention("graphics", null),
      ],
      [
        // Linear depth over twenty metres, and a two-centimetre hull.
        { pass: "depth", kind: "linear", rangeMetres: 20 },
        { pass: "normal", kind: "camera" },
        { pass: "outline", kind: "inverted-hull", edgeWidth: 0.02 },
        { pass: "pose", kind: "coco18", face: true, hands: true },
        { pass: "albedo", kind: "base-colour" },
        { pass: "graphics", kind: "straight-alpha" },
      ],
    );
  });

  test("records the selected depth and pose presets", (): void => {
    assert.deepEqual(
      controlConvention("depth", null, { depth: "relative" }),
      { pass: "depth", kind: "relative-inverse", near: "bright" },
    );
    assert.deepEqual(
      controlConvention("depth", null, { depth: "linear" }),
      { pass: "depth", kind: "linear", rangeMetres: 20 },
    );
    assert.deepEqual(
      controlConvention("pose", null, { pose: "bone-segments" }),
      { pass: "pose", kind: "bone-segments" },
    );
    assert.deepEqual(
      controlConvention("pose", null, { pose: "coco18" }),
      { pass: "pose", kind: "coco18", face: true, hands: true },
    );
    // A preset never rewrites another pass's record.
    assert.deepEqual(
      controlConvention("normal", null, { depth: "relative" }),
      { pass: "normal", kind: "camera" },
    );
  });

  test("records a mask as positional without a palette, else as its semantic palette", (): void => {
    const palette: IAutoMovieSemanticMask = {
      version: 2,
      protocol: "automovie.semantic-mask.v2",
      background: "#000000",
      entries: [],
      unaddressed: [],
      digest: "sha256:a",
    };
    assert.deepEqual(controlConvention("mask", null), { pass: "mask", kind: "positional" });
    assert.deepEqual(controlConvention("mask", palette), { pass: "mask", kind: "semantic", digest: "sha256:a", entries: [] });
    // Other passes ignore a palette.
    assert.deepEqual(controlConvention("normal", palette), { pass: "normal", kind: "camera" });
  });
});
