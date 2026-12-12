import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
} from "@automovie/interface";

import type { HumanThreadInput } from "../apparel/overhead/HumanThreadInput";
import { readHumanReachFootwear } from "./readHumanReachFootwear";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("readHumanReachFootwear", () => {
  test("works the foot with the cross-body hand unless a hold names one", () => {
    for (const [limb, held, hand] of [
      ["leftLeg", undefined, "right"],
      ["rightLeg", undefined, "left"],
      ["leftLeg", "left", "left"],
      ["rightLeg", "right", "right"],
    ] as const) {
      const { foot, hand: read, remove } = requireMotionValue(readHumanReachFootwear(
        context({}),
        thread({
          limb,
          ...(held === undefined ? {} : { held: { hand: held, site: "heelLeft" } }),
        }),
      ));
      assert.equal(foot, limb === "leftLeg" ? "left" : "right");
      assert.equal(read, hand);
      assert.equal(remove, false);
    }
    const { remove } = requireMotionValue(readHumanReachFootwear(
      context({}),
      thread({ direction: "off" }),
    ));
    assert.equal(remove, true);
  });

  test("admits only the staged footwear's opening site", () => {
    for (const [direction, reason] of [
      ["on", "use the staged footwear's opening site"],
      ["off", "use the opening and let removal select its heel-counter grip"],
    ] as const)
      refusal(
        readHumanReachFootwear(context({}), thread({ direction, opening: "cuff" })),
        "affordance", "opening", "cuff", reason,
      );
  });

  test("lets removal select its own grip", () => {
    refusal(
      readHumanReachFootwear(
        context({}),
        thread({ direction: "off", held: { hand: "right", site: "heelLeft" } }),
      ),
      "affordance", "opening", "heelLeft",
      "use the opening and let removal select its heel-counter grip",
    );
  });

  test("refuses a named grip the holding hand did not take", () => {
    for (const [record, reason] of [
      [{ site: "hold" }, "the right hand holds the staged footwear at hold"],
      [{}, "the right hand has no recorded grip site for the staged footwear"],
    ] as const)
      refusal(
        readHumanReachFootwear(
          context({ holds: { right: "shoe" }, holdSites: { right: record } }),
          thread({ held: { hand: "right", site: "heelLeft" } }),
        ),
        "parameter", "site", "heelLeft", reason,
      );
  });

  test("records a named grip only where the entry holds no record of it", () => {
    const left: IAutoMovieMotionHumanEntryState.IHoldSite = { site: "toe" };
    // The right hand holds another prop, so the shoe's named grip is new.
    const fresh: IAutoMovieMotionHumanActionContext = context({
      holds: { right: "bag" },
      holdSites: { left, right: { site: "strap" } },
    });
    const { context: bound } = requireMotionValue(readHumanReachFootwear(
      fresh,
      thread({ held: { hand: "right", site: "heelLeft" } }),
    ));
    assert.deepStrictEqual(bound.entry.holdSites, {
      left,
      right: { site: "heelLeft" },
    });
    assert.deepStrictEqual(fresh.entry.holdSites, {
      left,
      right: { site: "strap" },
    });

    // A grip the entry records already is the entry's own.
    for (const [entry, held] of [
      [{ holds: { right: "shoe" }, holdSites: { right: { site: "heelLeft" } } }, "heelLeft"],
      [{ holds: { right: "shoe" }, holdSites: { right: { site: "heelLeft" } } }, undefined],
      [{}, undefined],
    ] as const) {
      const given: IAutoMovieMotionHumanActionContext = context(entry);
      const { context: kept } = requireMotionValue(readHumanReachFootwear(
        given,
        thread(held === undefined ? {} : { held: { hand: "right", site: held } }),
      ));
      assert.equal(kept.entry, given.entry);
    }
  });

  test("passes the staged footwear as the exchange's prop", () => {
    const given: IAutoMovieMotionHumanActionContext = context({});
    const { context: bound } = requireMotionValue(readHumanReachFootwear(given, thread({})));

    assert.deepStrictEqual(bound.params, { prop: "shoe" });
    assert.equal(bound.subject, given.subject);
  });
});

function context(
  entry: Pick<Partial<IAutoMovieMotionHumanEntryState>, "holds" | "holdSites">,
): IAutoMovieMotionHumanActionContext {
  return {
    subject: "actor",
    params: { prop: "other" },
    entry: { holds: {}, ...entry },
  } as unknown as IAutoMovieMotionHumanActionContext;
}

function thread(props: Partial<HumanThreadInput>): HumanThreadInput {
  return { limb: "leftLeg", garment: "shoe", opening: "opening", ...props };
}

function refusal(
  result: ReturnType<typeof readHumanReachFootwear>,
  kind: string,
  axis: string,
  value: string,
  reason: string,
): void {
  assert.equal(result.value, null);
  const error = readMotionFinding(result);
  assert.deepEqual([error.kind, error.path, error.value, error.feasible, error.reason], [kind, axis, value, null, reason]);
}
