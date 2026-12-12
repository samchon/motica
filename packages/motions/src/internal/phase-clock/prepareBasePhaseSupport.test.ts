import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareBasePhaseSupport } from "./prepareBasePhaseSupport";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IBaseFootSupports } from "./IBaseFootSupports";

let standing: IAutoMovieMotionHumanActionContext;
beforeAll(async (): Promise<void> => {
  standing = motionActionContext(await humanFixtureBody("m-average"), {});
});

test("admits a stance with both feet planted on the ground", (): void => {
  const { left, right }: IBaseFootSupports = requireMotionValue(prepareBasePhaseSupport(standing, 1));
  assert.deepEqual([left.kind, right.kind], ["ground", "ground"]);
});

test("refuses a transition that does not start on two planted feet", (): void => {
  const lifted: IAutoMovieMotionHumanActionContext = {
    ...standing,
    entry: {
      ...standing.entry,
      feet: {
        ...standing.entry.feet,
        right: { ...standing.entry.feet.right, planted: false },
      },
    },
  };
  const result: ReturnType<typeof prepareBasePhaseSupport> = prepareBasePhaseSupport(lifted, 1);
  assert.equal(result.value, null);
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
  assert.equal(error.kind, "base");
  assert.equal(error.axis, "base");
});
