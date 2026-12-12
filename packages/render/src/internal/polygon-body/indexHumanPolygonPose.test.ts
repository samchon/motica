import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieHumanBonePlacement } from "@automovie/interface";

import { indexHumanPolygonPose } from "./indexHumanPolygonPose";

function at(bone: string): IAutoMovieHumanBonePlacement {
  return { bone, position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
}

describe("indexHumanPolygonPose", (): void => {
  test("indexes every placement by name, extra joints included", (): void => {
    const hips: IAutoMovieHumanBonePlacement = at("hips");
    const extra: IAutoMovieHumanBonePlacement = at("prop");
    const index: ReadonlyMap<string, IAutoMovieHumanBonePlacement> = indexHumanPolygonPose([extra, hips], ["hips"]);
    assert.deepEqual([...index], [["prop", extra], ["hips", hips]]);
  });

  test("refuses a repeated or non-unit placement and a missing required joint", (): void => {
    assert.throws((): unknown => indexHumanPolygonPose([at("hips"), at("hips")], ["hips"]), /Invalid or duplicate polygon placement: hips/u);
    assert.throws((): unknown => indexHumanPolygonPose([{ ...at("hips"), rotation: { x: 0, y: 0, z: 0, w: 0.5 } }], ["hips"]), /Invalid or duplicate polygon placement: hips/u);
    assert.throws((): unknown => indexHumanPolygonPose([at("hips")], ["hips", "head"]), /Missing polygon placement: head/u);
  });
});
