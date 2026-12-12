import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { readMissingGeometryRefusal } from "../test/engine/geometry/readMissingGeometryRefusal";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieLoftSectionFrame } from "@automovie/interface";


import type { ConstructionBoundaryFrameJets } from "./ConstructionBoundaryFrameJets";
import type { ConstructionBoundaryNative } from "./ConstructionBoundaryNative";
import { constructionBoundaryRegular } from "./constructionBoundaryRegular";

describe("constructionBoundaryRegular", () => {
  // Four constant extents and shoulders: an admitted native family.
  const field: ConstructionBoundaryNative = {
    kind: "native",
    inputs: {
      extents: [1, 2, 3, 4].map((v: number): [number, number, number] => [v, 0, 0]),
      shoulders: [0.3, 0.4, 0.5, 0.6].map((v: number): [number, number, number] => [v, 0, 0]),
    },
  };
  // The plane spanned by u = x and v = z has normal v × u = +y.
  const value: IAutoMovieLoftSectionFrame = { origin: [0, 0, 0], u: [1, 0, 0], v: [0, 0, 1] };
  const still: IAutoMovieLoftSectionFrame = { origin: [0, 0, 0], u: [0, 0, 0], v: [0, 0, 0] };
  const frame = (first: IAutoMovieLoftSectionFrame, at: IAutoMovieLoftSectionFrame = value): ConstructionBoundaryFrameJets => [at, first, still];

  test("admits a plane advancing along its normal", () => {
    assert.equal(requireGeometryValue(constructionBoundaryRegular(field, frame({ ...still, origin: [0, 1, 0] }), [0, 0])), null);
  });

  test("counts the lift's first derivative into the transverse speed", () => {
    assert.equal(requireGeometryValue(constructionBoundaryRegular(field, frame(still), [0, 2])), null);
    assert.equal(
      readMissingGeometryRefusal(constructionBoundaryRegular(field, frame({ ...still, origin: [0, 1, 0] }), [0, -1])),
      "The shared native end has a degenerate or nontransverse frame/lift jet.",
    );
  });

  test("refuses a frame without a normal", () => {
    assert.equal(
      readMissingGeometryRefusal(constructionBoundaryRegular(field, frame({ ...still, origin: [0, 1, 0] }, { origin: [0, 0, 0], u: [1, 0, 0], v: [2, 0, 0] }), [0, 0])),
      "The shared native end has a degenerate or nontransverse frame/lift jet.",
    );
  });

  test("refuses a plane whose normal turns", () => {
    assert.equal(
      readMissingGeometryRefusal(constructionBoundaryRegular(field, frame({ origin: [0, 1, 0], u: [0, 1, 0], v: [0, 0, 0] }), [0, 0])),
      "Different section orders require a boundary plane without normal turning.",
    );
  });
});
