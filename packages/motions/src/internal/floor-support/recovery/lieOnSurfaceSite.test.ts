import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance } from "@automovie/interface";

import { lieOnSurfaceSite } from "./lieOnSurfaceSite";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

function affordance(id: string, kind: IAutoMovieAffordance["kind"]): IAutoMovieAffordance {
  return {
    id,
    kind,
    frame: { translation: { x: 0, y: 0.5, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
    extent: null,
  };
}

describe("lieOnSurfaceSite", () => {
  const reader = { prop: { affordances: [affordance("leftSide", "seat"), affordance("mattress", "surface"), affordance("rightSide", "seat")] } };

  test("finds the affordance named with the kind asked for", () => {
    assert.equal(requireMotionValue(lieOnSurfaceSite(reader, "mattress", "surface")).id, "mattress");
    assert.equal(requireMotionValue(lieOnSurfaceSite(reader, "rightSide", "seat")).id, "rightSide");
  });

  test("refuses a missing name, or a name of another kind, on its axis", () => {
    for (const [id, kind, axis] of [
      ["mattress", "seat", "edge"],
      ["leftSide", "surface", "surface"],
      ["pillow", "surface", "surface"],
    ] as const) {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(lieOnSurfaceSite(reader, id, kind));
      assert.deepEqual([finding.kind, finding.axis, finding.value], ["affordance", axis, id]);
    }
    assert.equal(readMotionFinding(lieOnSurfaceSite({ prop: {} }, "mattress", "surface")).kind, "affordance");
  });
});
