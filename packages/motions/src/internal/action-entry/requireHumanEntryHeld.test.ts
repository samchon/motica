import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { admitHumanEntryHeld } from "./requireHumanEntryHeld";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

describe("admitHumanEntryHeld", (): void => {
  test("selects the requested holding hand and prefers the right hand when both hold the prop", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const both = motionActionContext(
      body,
      {},
      { holds: { left: "staff", right: "staff" } },
    );
    assert.equal(
      requireMotionValue(admitHumanEntryHeld(both, { prop: "staff", axis: "prop" })),
      "right",
    );
    assert.equal(
      requireMotionValue(admitHumanEntryHeld(both, { prop: "staff", side: "left", axis: "prop" })),
      "left",
    );
    const leftOnly = motionActionContext(body, {}, { holds: { left: "cup" } });
    assert.equal(
      requireMotionValue(admitHumanEntryHeld(leftOnly, { prop: "cup", axis: "prop" })),
      "left",
    );
  });

  test("refuses an unheld prop or wrong hand and lists currently held props as alternatives", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context = motionActionContext(body, {}, { holds: { left: "cup" } });
    const declined1: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, {
          prop: "cup",
          side: "right",
          axis: "prop",
        });
    assert.equal(declined1.value, null);
    assert.partialDeepStrictEqual(readMotionFinding(declined1), {
        kind: "affordance",
        axis: "prop",
        value: "cup",
        feasible: { kind: "alternatives", values: ["cup"] },
      });
    const declined2: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, { prop: "book", axis: "item" });
    assert.equal(declined2.value, null);
    assert.partialDeepStrictEqual(readMotionFinding(declined2), {
        kind: "affordance",
        axis: "item",
        value: "book",
        feasible: { kind: "alternatives", values: ["cup"] },
      });
  });
});
