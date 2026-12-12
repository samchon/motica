import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { ORIGIN } from "../../reference-frames/ORIGIN";
import { fixedFastenProp } from "./fixedFastenProp";
import { refuseHumanMissing } from "../../human-performance-reading/refuseHumanMissing";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

const FIXED: IAutoMovieMotionHumanProp = {
  subject: "cabinet",
  frame: ORIGIN,
  points: {},
  fixed: true,
};

function context(prop: IAutoMovieMotionHumanProp): {
  context: IAutoMovieMotionHumanActionContext;
  reader: IAutoMovieMotionHumanPropReader;
} {
  const reader: IAutoMovieMotionHumanPropReader = {
    prop,
    frame: (): IAutoMovieRigidTransform => prop.frame,
  };
  return {
    reader,
    context: {
      prop: (subject: string): IAutoMovieMotionHumanPropReader => {
        assert.equal(subject, prop.subject);
        return reader;
      },
    } as IAutoMovieMotionHumanActionContext,
  };
}

describe("fixedFastenProp", () => {
  test("locates an absent fixture at the fastening time", (): void => {
    const at: IAutoMovieMotionHumanActionContext = {
      ...context(FIXED).context,
      offset: 3,
      prop: (subject: string): never => { throw refuseHumanMissing("prop", subject, ["cabinet"]); },
    };
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(
      fixedFastenProp(at, "desk", "fastener.pull", 2),
    );
    assert.equal(error.value, "desk");
    assert.equal(error.location?.filmTime, 5);
  });

  test("reads a fixed rigid prop's own reader", () => {
    const { context: at, reader } = context(FIXED);
    assert.equal(requireMotionValue(fixedFastenProp(at, "cabinet", "fastener.pull")), reader);
  });

  test("refuses a prop that is not fixed or that moves, is worn, mounted or soft", () => {
    for (const prop of [
      { ...FIXED, fixed: undefined },
      { ...FIXED, fixed: false },
      { ...FIXED, motion: (): IAutoMovieRigidTransform => ORIGIN },
      { ...FIXED, worn: {} as IAutoMovieMotionHumanProp.IWorn },
      { ...FIXED, mounted: {} as IAutoMovieMotionHumanProp.IMounted },
      { ...FIXED, soft: {} as IAutoMovieMotionHumanProp.ISoftDomain },
    ] satisfies IAutoMovieMotionHumanProp[])
      assert.ok(((error: ReturnType<typeof readMotionFinding>): boolean =>
          error.kind === "affordance" &&
          error.axis === "fastener.button" &&
          error.value === "cabinet")(readMotionFinding(
        fixedFastenProp(context(prop).context, "cabinet", "fastener.button"),
      )));
  });
});
