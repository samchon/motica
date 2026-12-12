import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionChain, IAutoMovieVector3 } from "@automovie/interface";

import { bindLeggedSwingFold } from "./bindLeggedSwingFold";

/** A free link along -Y, flexing about `flexion`. */
function link(name: string, flexion: IAutoMovieVector3 = { x: 2, y: 0, z: 0 }): IAutoMovieMotionChain.ILink {
  return {
    link: name,
    rest: { position: { x: 0, y: -0.3, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    axes: { flexion, abduction: { x: 0, y: 0, z: 1 }, twist: { x: 0, y: 1, z: 0 } },
    limit: { type: "free" },
  };
}

const LEG: IAutoMovieMotionChain.ILink[] = ["shoulder", "upper", "lower", "cannon", "hoof"].map((name) => link(name));

describe("bindLeggedSwingFold", () => {
  test("binds the next-to-last link's unit flexion axis and direction", () => {
    assert.deepEqual(bindLeggedSwingFold(LEG, { link: "cannon", direction: -1 }), {
      index: 3,
      axis: { x: 1, y: 0, z: 0 },
      direction: -1,
      range: null,
    });
    assert.equal(bindLeggedSwingFold(LEG.slice(1), { link: "cannon", direction: 1 })!.index, 2);
  });

  test("bounds the fold by the folded link's clinical flexion range, and by nothing else", () => {
    const clinical: IAutoMovieMotionChain.ILink[] = [...LEG];
    clinical[3] = { ...LEG[3]!, limit: { type: "clinical", constraint: { flexion: { min: -10, max: 110 }, abduction: null, twist: null } } };
    assert.deepEqual(bindLeggedSwingFold(clinical, { link: "cannon", direction: 1 })?.range, { min: -10, max: 110 });
    // Any other declared range leaves the fold unbounded; the rig admits its turns.
    const coned: IAutoMovieMotionChain.ILink[] = [...LEG];
    coned[3] = { ...LEG[3]!, limit: { type: "cone", swing: 30, twist: { min: -10, max: 10 } } };
    assert.equal(bindLeggedSwingFold(coned, { link: "cannon", direction: 1 })?.range, null);
    const bounded: IAutoMovieMotionChain.ILink[] = [...LEG];
    bounded[0] = { ...LEG[0]!, limit: { type: "cone", swing: 30, twist: { min: -10, max: 10 } } };
    assert.equal(bindLeggedSwingFold(bounded, { link: "cannon", direction: 1 })?.range, null);
  });

  test("refuses a fold on the chain's first or tip link", () => {
    // test_motions_legged_swing_fold scenario 4.
    assert.equal(bindLeggedSwingFold(LEG, { link: "shoulder", direction: 1 }), null);
    assert.equal(bindLeggedSwingFold(LEG, { link: "hoof", direction: 1 }), null);
    assert.equal(bindLeggedSwingFold(LEG, { link: "missing", direction: 1 }), null);
  });

  test("refuses chains of other lengths, a zero or missing axis and a folded flexion that cannot hold the rest", () => {
    assert.equal(bindLeggedSwingFold(LEG.slice(2), { link: "cannon", direction: 1 }), null);
    const flat: IAutoMovieMotionChain.ILink[] = [...LEG];
    flat[3] = link("cannon", { x: 0, y: 0, z: 0 });
    assert.equal(bindLeggedSwingFold(flat, { link: "cannon", direction: 1 }), null);
    const bare: IAutoMovieMotionChain.ILink[] = [...LEG];
    bare[3] = { link: "cannon", rest: LEG[3]!.rest, limit: { type: "free" } };
    assert.equal(bindLeggedSwingFold(bare, { link: "cannon", direction: 1 }), null);
    // An immobile flexion folds no way, nor does a range without the rest's zero.
    for (const flexion of [null, { min: 5, max: 60 }, { min: -60, max: -5 }]) {
      const stiff: IAutoMovieMotionChain.ILink[] = [...LEG];
      stiff[3] = { ...LEG[3]!, limit: { type: "clinical", constraint: { flexion, abduction: null, twist: null } } };
      assert.equal(bindLeggedSwingFold(stiff, { link: "cannon", direction: 1 }), null, JSON.stringify(flexion));
    }
  });
});
