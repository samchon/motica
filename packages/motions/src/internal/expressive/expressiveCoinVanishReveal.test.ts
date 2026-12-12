import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";
import { AutoMovieMotionHumanEvaluator } from "../../index";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";

import type { AutoMovieMotionHumanExpressive } from "../../expressive/AutoMovieMotionHumanExpressive";
import { expressiveCoinVanishReveal } from "./expressiveCoinVanishReveal";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/**
 * The left hand palms a coin. The empty right hand, entered with the middle
 * finger flexed 8 degrees, opens over 0.25 s, shows for 0.5 s and recovers
 * over 0.25 s. The left middle finger enters flexed 4 degrees.
 */
const POSTURE: IAutoMovieMotionHumanPosture = {
  root: { x: 0, y: 0, z: 0 },
  yaw: 0,
  pitch: 0,
  roll: 0,
  joints: { rightMiddleProximal: [8, 0, 0], leftMiddleProximal: [4, 0, 0] },
  limbs: {},
};
const COIN: IAutoMovieMotionHumanProp = {
  subject: "coin",
  frame: { position: { x: 0, y: 0, z: 0 }, rotation: AutoMovieEngineQuaternion.identity() },
  points: {},
};
const PARAMS: AutoMovieMotionHumanExpressive.ICoinVanishReveal = {
  coin: COIN.subject,
  side: "right",
  open: [{ type: "pose", digit: "middle", flexion: [0, 0, 0] }],
  opening: 0.25,
  display: 0.5,
  recover: 0.25,
};

describe("expressiveCoinVanishReveal", () => {
  test("shows the empty hand after the opening and ends the display after it", async () => {
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(expressiveCoinVanishReveal(await context(true)));
    assert.ok(nclose(plan.end, 0.25 + 0.5 + 0.25));
    assert.equal(plan.decisive, "emptyHandShown");
    assert.deepEqual(plan.events.map(({ name }) => name), ["emptyHandShown", "displayEnded"]);
    assert.ok(nclose(plan.events[0]!.time, 0.25));
    assert.ok(nclose(plan.events[1]!.time, 0.75));
    for (const action of ["stand", "walk"] as const)
      assert.equal(plan.interrupts[action]?.[0]?.window.start, "displayEnded");
  });

  test("keeps the coin in the left hand over the whole act, with no release", async () => {
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(expressiveCoinVanishReveal(await context(true)));
    assert.deepEqual(plan.holds.map(({ prop, side }) => [prop, side]), [["coin", "left"]]);
    assert.equal(plan.holds[0]!.start, 0);
    assert.deepEqual([plan.launches.length, plan.mounts.length, plan.wears.length], [0, 0, 0]);
    const grip = plan.contacts.find(({ kind }) => kind === "grip");
    assert.equal(grip?.part, "leftHand");
    assert.ok(grip?.support.kind === "prop" && grip.support.subject === "coin");
    assert.deepEqual([grip.start, grip.end], [0, 1]);
  });

  test("opens the right middle finger for the display and returns it, the gripping finger unchanged", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(expressiveCoinVanishReveal(await context(true)));
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    for (const [at, flexion] of [[0.5, 0], [0, 8], [0.25, 0], [1, 8], [0.75, 0], [0.5, 0]] as const) {
      const pose: IAutoMovieMotionHumanPosture = read(at, [], undefined, POSTURE);
      assert.ok(Math.abs((pose.joints.rightMiddleProximal?.[0] ?? 0) - flexion) < 1e-7, `${at} s`);
      assert.ok(Math.abs((pose.joints.leftMiddleProximal?.[0] ?? 0) - 4) < 1e-7, `${at} s`);
    }
  });

  test("refuses a coin no hand holds and a displaying hand that holds it", async () => {
    const unheld = await context(false);
    const held = await context(true);
    const missing: ReturnType<typeof readMotionFinding> = readMotionFinding(expressiveCoinVanishReveal(unheld));
    assert.deepEqual([missing.kind, missing.axis], ["affordance", "coin"]);
    const occupied: ReturnType<typeof readMotionFinding> = readMotionFinding(expressiveCoinVanishReveal({ ...held, params: { ...PARAMS, side: "left" } }));
    assert.deepEqual([occupied.kind, occupied.axis], ["affordance", "side"]);
  });
});

async function context(
  palmed: boolean,
): Promise<IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExpressive.ICoinVanishReveal>> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  return motionActionContext(body, PARAMS, {
    posture: POSTURE,
    props: [COIN],
    ...(palmed ? { holds: { left: COIN.subject } } : {}),
  });
}
