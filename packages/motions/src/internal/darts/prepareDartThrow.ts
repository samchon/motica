import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { prepareReleaseHand } from "../throwing/prepareReleaseHand";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanPhases,
} from "../../authoring";
import type {
  AutoMovieMotionHumanDarts,
} from "../../sport/AutoMovieMotionHumanDarts";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { admitHumanEntryHeld } from "../action-entry/requireHumanEntryHeld";
import { poseKeysResult } from "../pose/poseKeys";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { DARTS_CUTS } from "./prepare-dart-throw/DARTS_CUTS";

/** Prepare the staged dart release from planted footing and the authored arm keys. */
export function prepareDartThrow(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanDarts.IThrow>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { dart, side, board, flight, prepare, deliver, follow, recover }: AutoMovieMotionHumanDarts.IThrow =
    context.params;
  const { ready, released, followed }: AutoMovieMotionHumanDarts.IThrow = context.params;
  const stance: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!stance.success) return stance;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  const held: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, { prop: dart, side, axis: "dart" });
  if (!held.success) return held;
  type Phase = "prepare" | "ready" | "release" | "relax";
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<Phase>> = AutoMovieMotionHumanPhases.sequenceResult<Phase>(context, {
    phases: [
      { name: "prepare", length: prepare, fixed: true, event: false },
      { name: "ready", length: deliver, fixed: true },
      { name: "release", length: follow, fixed: true },
      { name: "relax", length: recover, fixed: true },
    ],
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<Phase | "start" | "end"> = clock.value;
  const base: IAutoMovieMotionHumanPreparedPart =
    AutoMovieMotionHumanBase.entered(context, { phases });
  const entry: IAutoMovieMotionHumanPosture = {
    ...context.entry.posture,
    limbs: {},
  };
  const arm: ReturnType<typeof poseKeysResult> = poseKeysResult(
    context,
    {
      phases,
      channels: [`${side}Arm`],
      keys: [
        { time: "start", posture: entry },
        {
          time: "ready",
          posture: { ...entry, joints: { ...entry.joints, ...ready } },
        },
        {
          time: "release",
          posture: { ...entry, joints: { ...entry.joints, ...released } },
        },
        {
          time: "relax",
          posture: { ...entry, joints: { ...entry.joints, ...followed } },
        },
        { time: "end", posture: entry },
      ],
    },
  );
  if (!arm.success)
    return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases, base, parts: [arm],
    }), clock);
  const launch: ReturnType<typeof AutoMovieMotionHumanCustody.prepareLaunch> =
    AutoMovieMotionHumanCustody.prepareLaunch(
        AutoMovieMotionHumanAuthoring.over(context, [base, arm.value]),
        {
          phases,
          prop: dart,
          sides: [side],
          time: "release",
          aim: { type: "target", target: board, duration: flight },
        },
      );
  if (!launch.success)
    return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases, base, parts: [arm, launch],
    }), clock);
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [
      arm,
      ...prepareReleaseHand(context, {
        phases,
        side,
        shape: "flat",
        start: "release",
        end: "relax",
      }, launch),
    ],
    decisive: "release",
    interrupts: DARTS_CUTS,
  }), clock);
}
