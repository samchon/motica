import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineKinematics, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGesture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import { AutoMovieMotionHumanEvaluator } from "../../index";

import type { humanFixture } from "../test/human/fixtures/humanFixture";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { preparePaceHumanMotion } from "../action-placement/preparePaceHumanMotion";
import { prepareFrame as prepareHandFrame } from "../hand-placement/human-hand/prepareFrame";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { TRANSPORT_SPEED } from "../human-gesture/human-gesture-stroke/TRANSPORT_SPEED";
import { gesturePrepareStroke } from "./gesturePrepareStroke";

/** A gesture's stroke bound at its natural phases and the bones it displays at a second. */
async function stroke(
  params: IAutoMovieMotionHumanGesture.IParams,
  name: humanFixture.Name = "m-average",
): Promise<{
  body: IAutoMovieMotionHumanBody;
  motion: IAutoMovieMotionHumanPrepared;
  event: (name: string) => number;
  bones: (seconds: number) => IAutoMovieResolvedBones;
}> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody(name);
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, params);
  const { motion: outcome } = preparePaceHumanMotion((
    paced: IAutoMovieMotionHumanActionContext,
  ): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => {
    const prepared: ReturnType<typeof gesturePrepareStroke> = gesturePrepareStroke(paced, params);
    if (!prepared.success) return prepared;
    const { phases, bind }: IAutoMovieMotionHumanGesture.IPreparedStroke = prepared.value;
    const bound: ReturnType<typeof bind> = bind(phases);
    if (!bound.success) return withContactWarnings(bound, prepared);
    return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(paced, {
      phases: { ...phases, events: () => [] },
      base: bound.value.part,
      parts: [],
    }), prepared, bound);
  })(context);
  const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(outcome);
  const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
  const display = motionActionContext.prepareDisplay(body);
  return {
    body,
    motion,
    event: (name: string): number => motion.events.find((event) => event.name === name)!.time,
    bones: (seconds: number): IAutoMovieResolvedBones =>
      display(read(seconds, [], undefined, context.entry.posture)).bones,
  };
}

/** The fastest a bone travels between successive samples over a span, m/s. */
function peak(bones: (seconds: number) => IAutoMovieResolvedBones, bone: number, from: number, to: number): number {
  const step: number = 1 / 240;
  let fastest: number = 0;
  let before: IAutoMovieVector3 = bones(from)[bone]!.worldPosition;
  for (let k: number = 1; from + k * step <= to + 1e-9; ++k) {
    const after: IAutoMovieVector3 = bones(from + k * step)[bone]!.worldPosition;
    fastest = Math.max(fastest, AutoMovieEngineVector3.distance(before, after) / step);
    before = after;
  }
  return fastest;
}

// #4874. The raised hand clears the crown on the smallest body, where a cheer
// at full extent stood 0.4 mm under it and a smaller extent far lower, while
// the place mixed from the shoulder to overhead by the extent.
for (const name of ["f-small", "m-average"] as const satisfies readonly humanFixture.Name[])
  for (const kind of ["raiseHand", "cheer"] as const)
    test(`holds the ${kind} hand over the crown on ${name}`, async () => {
      const { body, event, bones } = await stroke({ kind, hand: "right" }, name);
      const middle: IAutoMovieResolvedBones = bones((event("strokeStart") + event("strokeEnd")) / 2);
      const crown = body.surfaces.regions.crown;
      const top: number = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(crown)(
        middle[AutoMovieEngineBoneIndex[crown.bone]]!,
      ).point.y;
      const hand: number = middle[AutoMovieEngineBoneIndex.rightHand]!.worldPosition.y;
      assert.ok(hand > top, `wrist ${(1000 * (hand - top)).toFixed(1)} mm above the crown`);
    });

// #4874. On the average and the one-below-average woman the arm raised
// overhead carried its elbow at 124.7 and 127.6 mm a frame (3.0 m/s) while
// only the wave's preparation was floored by the transport rate; every
// gesture's preparation and retraction now keep both joints under it.
for (const name of ["f-average", "f-minus-one"] as const satisfies readonly humanFixture.Name[])
  test(`carries the raised hand overhead within the transport rate on ${name}`, async () => {
    const { motion, event, bones } = await stroke({ kind: "raiseHand", hand: "right" }, name);
    for (const bone of ["rightLowerArm", "rightHand"] as const) {
      const index: number = AutoMovieEngineBoneIndex[bone];
      const rising: number = peak(bones, index, 0, event("strokeStart"));
      const returning: number = peak(bones, index, event("retract"), motion.end);
      assert.ok(rising <= TRANSPORT_SPEED, `${bone} rising at ${rising.toFixed(2)} m/s`);
      assert.ok(returning <= TRANSPORT_SPEED, `${bone} returning at ${returning.toFixed(2)} m/s`);
    }
  });

for (const side of ["left", "right"] as const satisfies readonly AutoMovieHumanSide[])
  test(`carries the ${side} hand to and from its wave within the transport rate around a 1.2 s stroke`, async () => {
    const { motion, event, bones } = await stroke({
      kind: "wave",
      hand: side,
      ...(side === "left" ? { manner: { variation: 0.75, consistency: 0.25 } } : {}),
    });
    const start: number = event("strokeStart");
    assert.ok(Math.abs(event("strokeEnd") - start - 1.2) <= 1e-9);
    for (const bone of [`${side}LowerArm`, `${side}Hand`] as const) {
      const index: number = AutoMovieEngineBoneIndex[bone];
      assert.ok(peak(bones, index, 0, start) <= TRANSPORT_SPEED, `${bone} rising`);
      assert.ok(peak(bones, index, event("retract"), motion.end) <= TRANSPORT_SPEED, `${bone} returning`);
    }
  });

for (const side of ["left", "right"] as const satisfies readonly AutoMovieHumanSide[])
  test(`holds the ${side} stop palm forward at the displayed shoulder's height`, async () => {
    const { body, event, bones } = await stroke({ kind: "stopPalm", hand: side });
    // Three quarters through the stroke, the palm is placed.
    const shown: IAutoMovieResolvedBones = bones(event("strokeStart") + 0.75 * (event("strokeEnd") - event("strokeStart")));
    const palm = prepareHandFrame(body, side, "palm", "flat")(shown);
    const shoulder: IAutoMovieVector3 = shown[AutoMovieEngineBoneIndex[`${side}UpperArm`]]!.worldPosition;
    assert.ok(Math.abs(palm.point.y - shoulder.y) <= 0.01, `${palm.point.y} against ${shoulder.y}`);
    assert.ok(palm.normal.z > 0.98, `${palm.normal.z}`);
  });
