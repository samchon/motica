import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanProp,
  IAutoMoviePhysicalShapeSphere,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareReleaseHand } from "../throwing/prepareReleaseHand";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanEntry,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanReach,
  AutoMovieMotionHumanStep,
} from "../../authoring";
import type { IStrideSportBallThrow } from "./IStrideSportBallThrow";
import type { Instant } from "./prepare-stride-sport-ball-throw/Instant";
import { admitHumanEntryHeld } from "../action-entry/requireHumanEntryHeld";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Compose the stride, arm delivery and spherical release on one clock. */
export function prepareStrideSportBallThrow(
  context: IAutoMovieMotionHumanActionContext<IStrideSportBallThrow>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { side, ball, stride, target, speed }: IStrideSportBallThrow = context.params;
  if (context.carrier !== undefined)
    return refuseHumanMotion({
      kind: "base",
      axis: "over",
      value: context.carrier.name,
      reason: "the stride delivery supplies its own ground support",
      fix: "place the delivery after a planted stand",
    }, context.entry.time, context.entry.posture.root);
  const held: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, { prop: ball, side, axis: "ball" });
  if (!held.success) return held;
  const found: ReturnType<typeof readHumanValidation<IAutoMovieMotionHumanProp>> =
    readHumanValidation(context, (): IAutoMovieMotionHumanProp => context.prop(ball).prop);
  if (!found.success) return found;
  const prop: IAutoMovieMotionHumanProp = found.value;
  const sphere: IAutoMoviePhysicalShapeSphere | undefined = AutoMovieMotionHumanCustody.rigidSphere(
    prop,
  );
  if (sphere === undefined || AutoMovieMotionHumanEntry.holding(context, ball).length !== 1)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "ball",
      value: ball,
      reason: "the delivery needs one rigid portable sphere held in the throwing hand alone",
      fix: `enter holding a spherical sports ball solely in the ${side} hand`,
    }, context.entry.time);
  const velocity: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("speed", speed, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "m/s",
  });
  if (!velocity.success) return velocity;

  // Crotin et al. distinguish stride-foot contact, double support and
  // release (PMID 25804970). The seconds are for a short staged throw.
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<Instant>> =
    AutoMovieMotionHumanPhases.sequenceResult<Instant>(context, {
      phases: [
        { name: "stride", length: 0.4, fixed: true, event: false },
        { name: "plant", length: 0.25, fixed: true },
        { name: "release", length: 0.55, fixed: true },
      ],
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<Instant> = clock.value;
  const planted: ReturnType<typeof AutoMovieMotionHumanStep.lunge<Instant>> = withContactWarnings(AutoMovieMotionHumanStep.lunge(
    context,
    {
      phases,
      side: side === "right" ? "left" : "right",
      travel: stride,
      start: "stride",
      time: "plant",
      back: "end",
    },
  ), clock);
  if (!planted.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base: planted, parts: [] });
  const based: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(
    context,
    [planted.value],
  );
  // Use the overarm row's wrist landmark after the lead foot has landed.
  const releaseTime: number = phases.time("release");
  const released: IAutoMovieResult<IAutoMovieMotionHumanCustody.IWristReleaseFrame, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanCustody.wristRelease(based, {
      prop: ball,
      side,
      landmark: { x: 0.41, y: 0.25, z: 0.44 },
      point: sphere.transform.position,
      time: releaseTime,
    });
  if (!released.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base: planted, parts: [released] });
  const through: ReturnType<typeof AutoMovieMotionHumanCustody.wristLaunchDirection> = AutoMovieMotionHumanCustody.wristLaunchDirection(
    released.value,
    target,
    speed,
  );
  if (!through.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base: planted, parts: [withContactWarnings(through, released)] });

  const arm: ReturnType<typeof AutoMovieMotionHumanReach.strike<Instant>> = AutoMovieMotionHumanReach.strike(based, {
      phases,
      side,
      limb: `${side}Arm`,
      goal: {
        effector: { type: "held", prop: ball },
        target: { type: "world", transform: released.value.release },
      },
      drive: { type: "speed", speed },
      impact: 1,
      through: through.value,
      follow: AutoMovieMotionHumanFrame.distance(context, "arm", 0.12),
      start: "start",
      time: "release",
      end: "end",
    });
  const reached: typeof arm = withContactWarnings(arm, released, through);
  if (!arm.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base: planted, parts: [reached] });
  const launch: ReturnType<typeof AutoMovieMotionHumanCustody.prepareLaunch<Instant>> = AutoMovieMotionHumanCustody.prepareLaunch(
    AutoMovieMotionHumanAuthoring.over(based, [arm.value]),
    {
      phases,
      prop: ball,
      sides: [side],
      time: "release",
      aim: { type: "speed", point: target, speed },
      followDisplayedHand: true,
    },
  );
  if (!launch.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base: planted, parts: [reached, launch] });
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: planted,
    parts: [
      reached,
      ...prepareReleaseHand(context, {
        phases,
        side,
        shape: "flat",
        start: "release",
      }, launch),
    ],
    decisive: "release",
  });
}
