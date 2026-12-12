import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGaze,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { resolve as resolveHumanSkill } from "../striking-timing/human-skill/resolve";
import { prepareHumanLookAt } from "./prepareHumanLookAt";

/** The cued lag of the head and trunk behind the eyes, seconds. */
const LAG: number = 0.0325;

/** A standing performer facing +Z and a fixed point 3 m from its eyes at `degrees` to its left, level. */
async function scene(degrees: number): Promise<{
  context: IAutoMovieMotionHumanActionContext;
  target: IAutoMovieMotionFrameTarget;
}> {
  const body = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const bones = body.poseResolution.prepareBones(["leftEye", "rightEye"]).map(context.entry.pose);
  const eyes: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
    bones[AutoMovieEngineBoneIndex.leftEye]!.worldPosition,
    bones[AutoMovieEngineBoneIndex.rightEye]!.worldPosition,
  )(0.5);
  const angle: number = (degrees * Math.PI) / 180;
  const point: IAutoMovieVector3 = AutoMovieEngineVector3.add(eyes, { x: 3 * Math.sin(angle), y: 0, z: 3 * Math.cos(angle) });
  return { context, target: { type: "world", transform: { position: point, rotation: { x: 0, y: 0, z: 0, w: 1 } } } };
}

/** A look over a reach-like action, from its start to its end. */
function look(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTarget,
  props: { recruit?: IAutoMovieMotionHumanGaze.Recruit; hanging?: readonly AutoMovieHumanSide[]; cue?: "seen" } = {},
): IAutoMovieMotionHumanPreparedPart {
  const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(context, { approach: 0.6, hold: 0.5, release: 0.4 }));
  return requireMotionValue(prepareHumanLookAt(context, { phases, start: "start", end: "end", target, ...props }));
}

/** Each joint track's bone and blend, in the part's order. */
function joints(part: IAutoMovieMotionHumanPreparedPart): string[] {
  return part.tracks.flatMap((track) => (track.type === "joint" ? [`${track.bone}:${track.blend}`] : []));
}

function event(part: IAutoMovieMotionHumanPreparedPart, name: string): number {
  return part.events.find((one) => one.name === name)!.time;
}

test("writes the parts each recruit turns, the trunk added to the stance and the rest replaced", async () => {
  const { context, target } = await scene(120);
  assert.deepEqual(joints(look(context, target, { recruit: "trunk" })), [
    "spine:add",
    "chest:add",
    "neck:replace",
    "head:replace",
    "leftEye:replace",
    "rightEye:replace",
  ]);
  assert.deepEqual(joints(look(context, target, { recruit: "head" })), [
    "neck:replace",
    "head:replace",
    "leftEye:replace",
    "rightEye:replace",
  ]);
  assert.deepEqual(joints(look(context, target, { recruit: "eyes" })), ["leftEye:replace", "rightEye:replace"]);
});

test("puts gazeOn at the eyes' saccade and settled where the slowest part arrives", async () => {
  // 120 degrees: the eyes saccade over 30 in 87 ms, the head turns its 60 in
  // 0.39 s and the trunk its capped 40 in 0.31 s, so the head settles last.
  const { context, target } = await scene(120);
  const part = look(context, target, { recruit: "trunk" });
  assert.ok(Math.abs(event(part, "gazeOn") - 0.087) <= 1e-9);
  assert.ok(Math.abs(event(part, "settled") - 0.39) <= 1e-9);
});

test("starts a cued head and trunk the lag after the eyes and settles that much later", async () => {
  const { context, target } = await scene(120);
  const part = look(context, target, { recruit: "trunk", cue: "seen" });
  const start = (bone: string): number =>
    part.tracks.find((track) => track.type === "joint" && track.bone === bone)!.start;
  assert.ok(Math.abs(start("neck") - start("leftEye") - LAG) <= 1e-12);
  assert.ok(Math.abs(start("chest") - start("leftEye") - LAG) <= 1e-12);
  assert.ok(Math.abs(event(part, "gazeOn") - 0.087) <= 1e-9);
  assert.ok(Math.abs(event(part, "settled") - (LAG + 0.39)) <= 1e-9);
});

test("swings hanging arms with the trunk only when the look turns it", async () => {
  const both: readonly AutoMovieHumanSide[] = ["left", "right"];
  const arms = (part: IAutoMovieMotionHumanPreparedPart): string[] =>
    joints(part).filter((joint) => joint.startsWith("leftUpperArm") || joint.startsWith("rightUpperArm"));
  const far = await scene(120);
  assert.deepEqual(arms(look(far.context, far.target, { recruit: "trunk", hanging: both })), [
    "leftUpperArm:replace",
    "rightUpperArm:replace",
  ]);
  assert.deepEqual(arms(look(far.context, far.target, { recruit: "head", hanging: both })), []);
  // 30 degrees stays within the eyes' and the head's shares: the trunk keeps still.
  const near = await scene(30);
  assert.deepEqual(arms(look(near.context, near.target, { recruit: "trunk", hanging: both })), []);
});

test("rests a quiet eye on the target its duration before the aimed movement opens", async () => {
  const { context, target } = await scene(30);
  const quiet = (level: "novice" | "elite") => {
    const skilled: IAutoMovieMotionHumanActionContext = { ...context, skill: resolveHumanSkill({ type: "level", level }, "unit") };
    const phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.of<never>>["value"]> = requireMotionValue(AutoMovieMotionHumanPhases.of(skilled, { delay: 1.5, approach: 0.8, hold: 0.3, release: 0.4 }));
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepareHumanLookAt(skilled, {
      phases,
      start: "approach",
      end: "end",
      target,
      recruit: "eyes",
      quiet: { opens: "approach", decisive: "contact" },
    }));
    const gaze: number = AutoMovieMotionHumanVariation.anticipation(skilled, {}).gaze;
    return { part, gaze, opens: phases.time("approach") };
  };
  const novice = quiet("novice");
  const elite = quiet("elite");
  for (const { part, gaze, opens } of [novice, elite]) {
    assert.ok(Math.abs(event(part, "gazeOn") - (opens - gaze)) <= 1e-9);
    assert.deepEqual(part.variations?.map((use) => use.value), [gaze]);
  }
  assert.ok(event(elite.part, "gazeOn") < event(novice.part, "gazeOn"));
});
