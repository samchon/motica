import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { admitHumanEntryPlanted } from "./requireHumanEntryPlanted";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

describe("admitHumanEntryPlanted", (): void => {
  test("admits when every selected foot is planted and ignores unselected unplanted feet", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const standing: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    assert.deepEqual(requireMotionValue(admitHumanEntryPlanted(standing)), ["left", "right"]);
    const leftOnly: IAutoMovieMotionHumanActionContext = {
      ...standing,
      entry: {
        ...standing.entry,
        feet: {
          ...standing.entry.feet,
          right: { ...standing.entry.feet.right, planted: false },
        },
      },
    };
    assert.deepEqual(requireMotionValue(admitHumanEntryPlanted(leftOnly, ["left"])), ["left"]);
  });

  test("refuses unplanted selected feet in order with the required base alternative", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const standing: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const airborne: IAutoMovieMotionHumanActionContext = {
      ...standing,
      entry: {
        ...standing.entry,
        feet: {
          left: { ...standing.entry.feet.left, planted: false },
          right: { ...standing.entry.feet.right, planted: false },
        },
      },
    };
    const declined1: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(airborne);
    assert.equal(declined1.value, null);
    assert.partialDeepStrictEqual(readMotionFinding(declined1), {
      kind: "base",
      axis: "base",
      value: ["left", "right"],
      feasible: { kind: "alternatives", values: ["left and right planted"] },
    });
    const rightUp: IAutoMovieMotionHumanActionContext = {
      ...standing,
      entry: {
        ...standing.entry,
        feet: {
          ...standing.entry.feet,
          right: { ...standing.entry.feet.right, planted: false },
        },
      },
    };
    const declined2: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(rightUp);
    assert.equal(declined2.value, null);
    assert.partialDeepStrictEqual(readMotionFinding(declined2), {
      kind: "base",
      axis: "base",
      value: ["right"],
    });
  });
});
