import assert from "node:assert/strict";
import { test } from "vitest";

import type { IAutoMovieMotionFrameTarget, IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanHammerTurn } from "@automovie/interface";

import type { IHammerTurnHeldPlan } from "../internal/field-athletics/IHammerTurnHeldPlan";
import type { IHammerTurnPlan } from "../internal/field-athletics/IHammerTurnPlan";
import { planHammerTurn } from "../internal/field-athletics/planHammerTurn";
import { planHammerTurnHeld } from "../internal/field-athletics/planHammerTurnHeld";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { AutoMovieMotionHumanSport } from "./AutoMovieMotionHumanSport";

/**
 * Each full hammer turn transfers through a heel and a ball before release.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The fixture names the entered implement, fixed sockets and unwrapped body yaw.
 * @evidence contracts/development/testing.md#behavioral-verification The public template composes distinct planted and pivot support windows and releases the implement with the fitted motion.
 * @evidence contracts/development/testing.md#independent-expectations One 0.25 s wind-up and six 0.125 s phases put the two-turn release at 1 s.
 */
test("lays heel-ball turns and releases the implement at the grip's measured rate", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const posture = (yaw: number): IAutoMovieMotionHumanHammerTurn["windup"]["posture"] => ({ yaw, pitch: 0, roll: 0, lift: 0, joints: {} });
  const target: IAutoMovieMotionFrameTarget = {
    type: "world", transform: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  };
  const beat = (yaw: number): IAutoMovieMotionHumanHammerTurn["turns"][number]["heel"] => ({ seconds: 0.125, posture: posture(yaw), target });
  const implement: IAutoMovieMotionHumanHammerTurn.IImplement = { prop: "hammer", hand: "right", support: "handle", freedom: { type: "fixed" } };
  const params: IAutoMovieMotionHumanHammerTurn = {
    pivot: "left",
    windup: { seconds: 0.25, posture: posture(0) },
    turns: [
      { heel: beat(120), ball: beat(240), plant: beat(360) },
      { heel: beat(480), ball: beat(600), plant: beat(720) },
    ],
    recovery: { seconds: 0.25, posture: posture(750) },
    release: true,
    implement,
  };
  const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanHammerTurn> = motionActionContext(body, params, { holds: { right: "hammer" } });
  const plan: IHammerTurnPlan = requireMotionValue(planHammerTurn(context));
  assert.deepEqual(plan.support.contacts.filter(({ kind }) => kind === "pivot").map(({ effector }) =>
    effector.type === "foot" ? [effector.side, effector.point] : [],
  ), [["left", "heel"], ["left", "ball"], ["left", "heel"], ["left", "ball"]]);
  assert.equal(plan.support.keys?.find(({ time }) => time === "plant1")?.stop, false);

  const held: IHammerTurnHeldPlan = requireMotionValue(planHammerTurnHeld(context, plan.phases, implement, true));
  assert.equal(held.grip.side, "left");
  assert.equal(held.grip.release, "release");
  assert.deepEqual(held.launch?.aim, { type: "inherit" });
  assert.equal(plan.decisive, "release");
  assert.ok(held.launch !== undefined);
  assert.deepEqual([held.launch.prop, plan.phases.time(held.launch.time)], ["hammer", 1]);

  const declined: ReturnType<typeof AutoMovieMotionHumanSport.hammerTurn> = AutoMovieMotionHumanSport.hammerTurn({
    ...context, params: { ...params, turns: [{ heel: beat(90), ball: beat(180), plant: beat(270) }] },
  });
  assert.equal(readMotionFinding(declined).axis, "turns[0]");
  assert.equal(declined.value, null);
});
