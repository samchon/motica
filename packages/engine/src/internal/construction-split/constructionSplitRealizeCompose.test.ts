import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { readMissingGeometryRefusal } from "../test/engine/geometry/readMissingGeometryRefusal";
import type {
  IAutoMovieConstructionSplit,
  IAutoMovieConstructionSplitCompose,
  IAutoMovieLoftChain,
  IAutoMovieSolidSurface,
} from "@automovie/interface";


import type { IConstructionSplitRealizeFace } from "./IConstructionSplitRealizeFace";
import { constructionSplitRealizeCompose } from "./constructionSplitRealizeCompose";

describe("constructionSplitRealizeCompose", () => {
  const surface = { name: "host", orientation: 1 } as IAutoMovieSolidSurface;
  const node = { count: 8, children: [{ partFace: "left" }, { partFace: "right" }] } as unknown as IAutoMovieConstructionSplit;
  const declared = {} as IAutoMovieConstructionSplit.ICompose;
  const basis = {} as IAutoMovieConstructionSplitCompose.IBasis;
  const face = (read: IAutoMovieConstructionSplitCompose.IChild | null): IConstructionSplitRealizeFace => ({
    index: 0,
    chain: { name: "child" } as IAutoMovieLoftChain,
    surface,
    into: 1,
    kind: "start",
    domain: [0, 10],
    read,
  });

  test("refuses a host end section without a frame", () => {
    assert.equal(
      readMissingGeometryRefusal(constructionSplitRealizeCompose(node, declared, surface, 0, null, [])),
      "the host's end section has no frame",
    );
  });

  test("refuses the first child face whose facing end section has no frame", () => {
    const read = {} as IAutoMovieConstructionSplitCompose.IChild;
    assert.equal(
      readMissingGeometryRefusal(constructionSplitRealizeCompose(node, declared, surface, 0, basis, [face(read), face(null)])),
      "the child face right's facing end section has no frame",
    );
  });
});
