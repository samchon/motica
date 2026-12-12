import assert from "node:assert/strict";
import { test } from "vitest";

import type { IAutoMovieMotionEvent, IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanBaseball, IAutoMovieMotionHumanBody } from "@automovie/interface";

import type { IBaseballStance } from "../internal/baseball/IBaseballStance";
import { planBaseballGrounder } from "../internal/baseball/planBaseballGrounder";
import { prepareBaseballStance } from "../internal/baseball/prepareBaseballStance";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";

/**
 * The fielding pose presents the non-throwing hand at a live ball's cue.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The throw and baseball identify one live reception from the crouch.
 * @evidence contracts/development/testing.md#behavioral-verification The public baseball template delegates interception and capture on the fitted base.
 * @evidence contracts/development/testing.md#independent-expectations The capture belongs to the glove hand of the stated right-hand thrower and shares the ready cue.
 */
test("fields an anchored ball with the opposite hand at the ready cue", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const grounder: IAutoMovieMotionHumanBaseball.IGrounder = { partner: "hit", ball: "baseball" };
  const params: IAutoMovieMotionHumanBaseball.IParams = {
    kind: "groundBall",
    hold: 0.4,
    grounder,
  };
  const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBaseball.IParams> = {
    ...motionActionContext(body, params), dominance: { hand: "right", foot: "right" },
  };
  const stance: IBaseballStance = requireMotionValue(prepareBaseballStance(context));
  const ready: IAutoMovieMotionEvent | undefined = stance.phases.events().find(({ name }) => name === "ready");
  assert.ok(ready);
  assert.equal(stance.decisive, "ready");
  assert.equal(stance.lowered.beneath?.length, 2);

  const bare: ReturnType<typeof planBaseballGrounder> = planBaseballGrounder(stance, grounder);
  assert.ok(bare.type === "bare");
  assert.deepEqual(bare.solve, {
    prop: "baseball", sides: ["left"], anchor: "hit", start: 0,
    end: ready.time, time: ready.time, reachAxis: "partner",
  });
  assert.equal(bare.take.time, "ready");
  assert.equal(bare.take.phases.time(bare.take.time), bare.solve.time);

  const gloved: ReturnType<typeof planBaseballGrounder> = planBaseballGrounder(stance, { ...grounder, glove: "mitt" });
  assert.ok(gloved.type === "gloved");
  assert.equal(stance.lowered.beneath?.length, 2);
  const pocket: typeof gloved.request = gloved.request;
  assert.equal(pocket.phases.time(pocket.time), ready.time);
  assert.deepEqual([pocket.glove, pocket.side, pocket.ball, pocket.partner], ["mitt", "left", "baseball", "hit"]);
});
