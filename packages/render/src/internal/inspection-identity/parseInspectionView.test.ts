import assert from "node:assert/strict";
import type { IAutoMovieInspectionViewError } from "@automovie/interface";
import { describe, test } from "vitest";
import { parseInspectionView } from "./parseInspectionView";
import { readInspectionView } from "./readInspectionView";

describe("parseInspectionView", (): void => {
  test("parses film, named and fixed camera views with switches", (): void => {
    assert.deepEqual(parseInspectionView("film"), { type: "film" });
    assert.deepEqual(parseInspectionView("front@ortho@follow"), {
      type: "named",
      name: "front",
      orthographic: true,
      follow: true,
      focus: null,
    });
    assert.deepEqual(parseInspectionView("0,4,0:0,0,0@ortho=0.004@up=0,0,-1"), {
      type: "fixed",
      position: { x: 0, y: 4, z: 0 },
      target: { x: 0, y: 0, z: 0 },
      up: { x: 0, y: 0, z: -1 },
      metresPerPixel: 0.004,
    });
  });

  test("refuses empty views, switches on film, coincident fixed cameras, collinear up and invalid combinations", (): void => {
    assert.throws(() => parseInspectionView(""), /view/iu);
    assert.throws(() => parseInspectionView("film@ortho"), /film/iu);
    assert.throws(() => parseInspectionView("1,1,1:1,1,1"), /coincide|point|view/iu);
    assert.throws(() => parseInspectionView("0,1,4:0,1,0@up=0,0,-1"), /line of sight/iu);
    assert.throws(() => parseInspectionView("front@focus=a@flagged"), /focus|flagged/iu);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Covers a grammar refusal as both a validation finding and the parsing convenience error.
   * @evidence contracts/development/testing.md#behavioral-verification Reads a written film view with a disallowed switch through the grammar and its throwing adapter.
   * @evidence contracts/development/testing.md#independent-expectations The finding points at the supplied text and the adapter preserves its explanation verbatim.
   */
  test("carries a view grammar error through its throwing adapter", (): void => {
    const text: string = "film@ortho";
    const result: ReturnType<typeof readInspectionView> = readInspectionView(text);
    if (result.success) assert.fail("A switch on the film camera was accepted");
    assert.equal(result.value, null);
    const errors: readonly IAutoMovieInspectionViewError[] = result.errors;
    assert.deepEqual(errors.map(({ domain, kind, path, value }) => [domain, kind, path, value]), [
      ["inspection", "view-request", "$input", text],
    ]);
    assert.throws(() => parseInspectionView(text), { message: errors[0]!.reason });
  });
});
