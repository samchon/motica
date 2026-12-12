import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanDefault, IAutoMovieMotionFrameTarget, IAutoMovieMotionHumanEffector, IAutoMovieMotionHumanPreparedPart } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanTrunkWithinReach } from "./prepareHumanTrunkWithinReach";

describe("prepareHumanTrunkWithinReach", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  function at(z: number): IAutoMovieMotionFrameTarget {
    return { type: "world", transform: { position: { x: -0.2, y: 1.1, z }, rotation: { x: 0, y: 0, z: 0, w: 1 } } };
  }
  function within(effector: IAutoMovieMotionHumanEffector, z: number): ReturnType<typeof prepareHumanTrunkWithinReach> {
    return prepareHumanTrunkWithinReach(context, { leans: [{ goal: { effector, target: at(z) }, start: 0, time: 0.5, end: 1.5 }] });
  }

  test("prepares nothing without a goal", () => {
    assert.equal(requireMotionValue(prepareHumanTrunkWithinReach(context, { leans: [] })).tracks.length, 0);
  });

  test("refuses an effector a hinge cannot carry, naming the ones it can", () => {
    const result: ReturnType<typeof within> = within({ type: "foot", side: "left" } as IAutoMovieMotionHumanEffector, 0.4);
    assert.equal(result.value, null);
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(refused?.kind, "parameter");
    assert.equal(refused?.axis, "leans[0].goal.effector");
    assert.deepEqual(refused?.feasible, { kind: "alternatives", values: ["hand", "head", "held", "back", "chest"] });
  });

  test("keeps the custody refusal for a goal on a prop the performer is not holding", (): void => {
    const result: ReturnType<typeof within> = within({ type: "held", prop: "cup" }, 0.4);
    assert.equal(result.value, null);
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(error.kind, "affordance");
    assert.equal(error.axis, "goal.effector.prop");
    assert.equal(error.value, "cup");
    assert.equal(error.location?.filmTime, context.offset);
  });

  test("refuses a goal no hinge within the hips' flexion brings into reach", () => {
    const result: ReturnType<typeof within> = within({ type: "hand", side: "left" }, 4);
    assert.equal(result.value, null);
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(refused?.kind, "reach");
    assert.equal(refused.location?.filmTime, context.offset + 0.5);
    assert.equal(refused?.axis, "leans[0].goal.target");
  });

  test("cites the shared reach margin for a hand goal that names none", () => {
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(within({ type: "hand", side: "left" }, 0.4));
    assert.deepEqual(part.defaults.map((use: IAutoMovieMotionHumanDefault.IUse): string => use.key), ["reach.margin"]);
  });
});
