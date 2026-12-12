import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanKiss,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanTrunk } from "../../authoring/AutoMovieMotionHumanTrunk";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { prepareHumanKissAction } from "./prepareHumanKissAction";

/** How far the partner stands ahead of the kisser, metres. */
const AHEAD: number = 0.6;

/**
 * A kiss on the forehead of a partner facing the kisser `ahead` metres away,
 * the partner standing `drop` metres lower, as on the floor below a step, or
 * higher for a negative `drop`.
 */
async function kiss(drop: number, ahead: number = AHEAD): Promise<{
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKiss.IParams>;
  act: ReturnType<typeof prepareHumanKissAction>;
}> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const standing: IAutoMovieMotionHumanPosture = motionActionContext(body, {}, {
    at: { x: 0, y: 0, z: ahead },
    yaw: 180,
  }).entry.posture;
  const partner: IAutoMovieMotionHumanPosture = {
    ...standing,
    root: { ...standing.root, y: standing.root.y - drop },
  };
  const context = motionActionContext<IAutoMovieMotionHumanKiss.IParams>(
    body,
    { partner: "b", region: "forehead" },
    { partners: [{ subject: "b", body, plan: { end: 4, events: [], contacts: [], posture: () => partner } }] },
  );
  return { context, act: prepareHumanKissAction(context) };
}

/**
 * How far the kisser's left knee has bent further and its left ankle has
 * flexed further than at entry when the lips meet, degrees.
 */
function legs(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKiss.IParams>,
  act: Exclude<ReturnType<typeof prepareHumanKissAction>["value"], null>,
): { knee: number; ankle: number } {
  const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
    AutoMovieMotionHumanEvaluator.prepareRead(context.body, requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, act)));
  const { joints } = read(act.phases.time("contact"), [], undefined, context.entry.posture);
  const entry = context.entry.posture.joints;
  return {
    knee: joints.leftLowerLeg![0] - entry.leftLowerLeg![0],
    ankle: joints.leftFoot![0] - entry.leftFoot![0],
  };
}

/** The kiss's head part as the head command writes it with no recourse. */
function unaided(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKiss.IParams>,
  act: Exclude<ReturnType<typeof prepareHumanKissAction>["value"], null>,
): ReturnType<typeof AutoMovieMotionHumanTrunk.head> {
  return AutoMovieMotionHumanTrunk.head(context, {
    phases: act.phases,
    goal: {
      effector: { type: "head", point: "mouth" },
      target: { type: "site", entity: "b", site: "forehead" },
      align: "contact",
    },
    start: "start",
    time: "contact",
    holdEnd: "part",
    end: "end",
    lean: true,
  });
}

test("sinks the knees to a forehead below what the lean, spine and neck reach", async () => {
  // A quarter metre down, the head command alone leaves the mouth short at
  // contact; the kiss closes the miss on its knees.
  const { context, act: result } = await kiss(0.25);
  const act = requireMotionValue(result);
  const direct: ReturnType<typeof unaided> = unaided(context, act);
  const { knee, ankle }: ReturnType<typeof legs> = legs(context, act);
  assert.equal(direct.success, false, `quarter metre: knee ${knee}, ankle ${ankle}`);
  const miss: ReturnType<typeof readMotionFinding> = readMotionFinding(direct);
  assert.equal(miss.axis, "goal.target");
  assert.ok(miss.reason.includes("the spine and the neck bring the head point no nearer"));
  // The knees sink; the heels stay down.
  assert.ok(knee > 5 && ankle > 0, `knee ${knee}, ankle ${ankle}`);
});

test("closes the extra height of a knee sink below the admitted lean", async (): Promise<void> => {
  // The 20 cm lean below is admitted without recourse. The lower command
  // can add up to 12 cm to that drop with both feet planted.
  const lower: Awaited<ReturnType<typeof kiss>> = await kiss(0.2 + 0.12);
  const act: NonNullable<typeof lower.act.value> = requireMotionValue(lower.act);
  const direct: ReturnType<typeof unaided> = unaided(lower.context, act);
  const { knee, ankle }: ReturnType<typeof legs> = legs(lower.context, act);
  assert.equal(direct.success, false, `knee ${knee}, ankle ${ankle}`);
  const miss: ReturnType<typeof readMotionFinding> = readMotionFinding(direct);
  assert.equal(miss.axis, "goal.target");
  assert.ok(miss.reason.includes("the spine and the neck bring the head point no nearer"));
  assert.ok(knee > 5 && ankle > 0, `knee ${knee}, ankle ${ankle}`);
});

test("keeps a forehead the lean reaches exactly as the head command alone writes it", async () => {
  const { context, act: result } = await kiss(0.2);
  const act = requireMotionValue(result);
  assert.deepEqual(act.parts[0], requireMotionValue(unaided(context, act)));
});

test("rises on the heels to a forehead above what the lean, spine and neck reach", async () => {
  // A partner 2 cm higher and 0.55 m ahead: the forehead sits above the
  // standing mouth, out of the head command's reach; the kiss closes the miss
  // on its toes.
  const { context, act: result } = await kiss(-0.02, 0.55);
  const act = requireMotionValue(result);
  const miss: ReturnType<typeof readMotionFinding> = readMotionFinding(unaided(context, act));
  assert.equal(miss.axis, "goal.target");
  assert.ok(miss.reason.includes("the spine and the neck bring the head point no nearer"));
  // The heels rise; the knees keep their entry bend.
  const { knee, ankle } = legs(context, act);
  assert.ok(Math.abs(knee) < 0.1 && ankle < -10, `knee ${knee}, ankle ${ankle}`);
});

test("refuses a forehead no lean, sink or rise brings the lips to on the kiss's region", async () => {
  // A partner 1.3 m ahead: the head command's miss is the kiss's region out of
  // reach, which the author repairs where the partner stands.
  const { act } = await kiss(0, 1.3);
  const error = readMotionFinding(act);
  assert.equal(error.kind, "reach");
  assert.equal(error.axis, "region");
  assert.equal(error.value, "forehead");
  assert.ok(error.reason.includes("the spine and the neck bring the head point no nearer"));
});
