import { requireMotionValue } from "../../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody, IAutoMovieMotionHumanPhases } from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { prepareBaseCrawlDescent } from "./prepareBaseCrawlDescent";
import { readMotionFinding } from "../../test/motions/readMotionFinding";

describe("prepareBaseCrawlDescent", () => {
  async function setup(toPalms: number, settle: number, base: "standing" | "crouched" = "standing") {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {}, { seed: "crawl-descent", base: { kind: base } });
    const phases: IAutoMovieMotionHumanPhases<"start" | "lower" | "palms" | "down" | "end"> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "lower", length: toPalms, fixed: true, event: false },
          { name: "palms", length: settle, fixed: true },
          { name: "down", length: 0, fixed: true },
        ],
      }));
    return { context, phases };
  }
  function finding(result: ReturnType<typeof prepareBaseCrawlDescent>): readonly [string, string] {
    const { kind, axis }: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    return [kind, axis];
  }

  test("admits a palm landing strictly inside the descent", async () => {
    const { context, phases } = await setup(0.5, 0.75);
    assert.equal(prepareBaseCrawlDescent(context, { phases, start: "lower", palms: "palms", end: "down" }).success, true);
  });

  test("refuses a palm landing at the descent's start or end", async () => {
    for (const [toPalms, settle] of [[0, 0.75], [0.5, 0]] as const) {
      const { context, phases } = await setup(toPalms, settle);
      assert.deepEqual(
        finding(prepareBaseCrawlDescent(context, { phases, start: "lower", palms: "palms", end: "down" })),
        ["parameter", "palms"],
        `${toPalms}, ${settle}`,
      );
    }
  });

  test("refuses a prone landing, which this descent cannot reach", async () => {
    const { context, phases } = await setup(0.5, 0.75);
    assert.deepEqual(
      finding(prepareBaseCrawlDescent(context, { phases, start: "lower", palms: "palms", end: "down", posture: "prone" })),
      ["affordance", "posture"],
    );
  });

  test("refuses to start from anything but standing", async () => {
    const { context, phases } = await setup(0.5, 0.75, "crouched");
    assert.deepEqual(
      finding(prepareBaseCrawlDescent(context, { phases, start: "lower", palms: "palms", end: "down" })),
      ["base", "base"],
    );
  });
});
