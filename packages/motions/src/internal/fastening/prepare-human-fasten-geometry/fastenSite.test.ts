import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { testAffordance } from "../../test/motions/testAffordance";
import { ORIGIN } from "../../reference-frames/ORIGIN";
import { fastenSite } from "./fastenSite";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

const THUMB: IAutoMovieAffordance = testAffordance("thumb", "surface", {
  x: 0,
  y: 0.004,
  z: 0,
});
const INDEX: IAutoMovieAffordance = testAffordance("index", "surface", {
  x: 0,
  y: -0.004,
  z: 0,
});
const READER: IAutoMovieMotionHumanPropReader = {
  prop: {
    subject: "fastener",
    frame: ORIGIN,
    points: {},
    affordances: [THUMB, INDEX],
  },
  frame: (): IAutoMovieRigidTransform => ORIGIN,
};

describe("fastenSite", () => {
  test("reads the affordance named by the id among the prop's others", () => {
    assert.equal(requireMotionValue(fastenSite(READER, "thumb", "fastener.pull")), THUMB);
    assert.equal(requireMotionValue(fastenSite(READER, "index", "fastener.pull")), INDEX);
  });

  test("refuses an undeclared id on the asked axis", () => {
    for (const reader of [
      READER,
      { ...READER, prop: { ...READER.prop, affordances: undefined } },
    ])
      assert.ok(((error: ReturnType<typeof readMotionFinding>): boolean =>
          error.kind === "affordance" &&
          error.axis === "fastener.opening" &&
          error.value === "opening")(readMotionFinding(
        fastenSite(reader, "opening", "fastener.opening"),
      )));
  });
});
