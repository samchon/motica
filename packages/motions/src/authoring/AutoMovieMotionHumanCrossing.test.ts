import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { AutoMovieMotionHumanCrossing } from "./AutoMovieMotionHumanCrossing";

/** A missing fixture cannot authorize a crossing or produce a vault. */
describe("crossing fixture admission", (): void => {
  const body: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

  test("clear identifies an absent obstacle at the action origin", async (): Promise<void> => {
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(await body, {}, { offset: 2 });
    const checked: ReturnType<typeof AutoMovieMotionHumanCrossing.clear> =
      AutoMovieMotionHumanCrossing.clear(context, { obstacles: ["bar"], end: 0.5 });
    const finding: IAutoMovieMotionError = readMotionFinding(checked);
    assert.equal(checked.value, null);
    assert.deepEqual([finding.kind, finding.axis, finding.value], ["affordance", "obstacle", "bar"]);
    assert.equal(finding.location?.filmTime, 2);
  });

  test("a missing vault deck identifies the prop before reading its top", async (): Promise<void> => {
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(await body, {});
    const vault: ReturnType<typeof AutoMovieMotionHumanCrossing.prepareVault> =
      AutoMovieMotionHumanCrossing.prepareVault({
        ...context,
        params: { kind: "vault", over: { prop: "deck", point: "top" } },
      });
    const finding: IAutoMovieMotionError = readMotionFinding(vault);
    assert.equal(vault.value, null);
    assert.deepEqual([finding.kind, finding.axis, finding.value], ["affordance", "surface.prop", "deck"]);
  });
});
