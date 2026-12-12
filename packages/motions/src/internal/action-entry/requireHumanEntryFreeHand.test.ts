import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { admitHumanEntryFreeHand } from "./requireHumanEntryFreeHand";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

describe("admitHumanEntryFreeHand", (): void => {
  test("returns the side when the hand neither holds a prop nor bears on a support", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context = motionActionContext(
      body,
      {},
      {
        holds: { right: "cup" },
        supports: [
          {
            part: "rightHand",
            kind: "plant",
            support: { kind: "ground" },
          },
        ],
      },
    );
    assert.equal(
      requireMotionValue(admitHumanEntryFreeHand(context, { side: "left", axis: "hand" })),
      "left",
    );
  });

  test("refuses a hand holding a prop, naming the prop as the refused value", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context = motionActionContext(body, {}, { holds: { left: "lamp" } });
    const declined1: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side: "left", axis: "hand" });
    assert.equal(declined1.value, null);
    assert.partialDeepStrictEqual(readMotionFinding(declined1), {
        kind: "affordance",
        axis: "hand",
        value: "lamp",
      });
  });

  test("refuses a hand bearing on a support, naming the hand part", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context = motionActionContext(
      body,
      {},
      {
        supports: [
          {
            part: "rightHand",
            kind: "plant",
            support: { kind: "ground" },
          },
        ],
      },
    );
    const declined2: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side: "right", axis: "reach" });
    assert.equal(declined2.value, null);
    assert.partialDeepStrictEqual(readMotionFinding(declined2), {
        kind: "affordance",
        axis: "reach",
        value: "rightHand",
      });
  });
});
