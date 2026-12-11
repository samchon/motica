import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanLegChange } from "../action-preparation/prepareHumanLegChange";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanRootChange } from "../action-preparation/prepareHumanRootChange";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { prepareHumanLegGoal } from "../limb-chain-placement/prepareHumanLegGoal";
import type { IHumanChangeKey } from "../prepared-tracks/IHumanChangeKey";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareHipJoints } from "../rider-placement/equestrian/prepareHipJoints";
import type { ILegShiftTrajectory } from "./prepare-human-reach-leg-shift/ILegShiftTrajectory";
import { observeHumanReach } from "./observeHumanReach";
import type { IReachDisc } from "./prepare-human-reach-leg-shift/IReachDisc";
import { nearestInDiscs } from "./prepare-human-reach-leg-shift/nearestInDiscs";
import { reachDisc } from "./prepare-human-reach-leg-shift/reachDisc";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Prepare a level shift and close the opposite leg on its entry plant. */
export function prepareHumanReachLegShift(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  trajectory: ILegShiftTrajectory,
  actionEnd: number,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart | undefined, IAutoMovieMotionError, null> {
  const standing: AutoMovieHumanSide = side === "left" ? "right" : "left";
  const foot: IAutoMovieMotionHumanActionContext["entry"]["feet"][AutoMovieHumanSide] =
    context.entry.feet[standing];
  const plant: IAutoMovieMotionHumanEntryState.ISupport | undefined =
    context.entry.supports.find(
      ({ kind, part }): boolean => kind === "plant" && part === `${standing}Foot`,
    );
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context);
  const hipsOf: ReturnType<typeof prepareHipJoints> = prepareHipJoints(
    context.body,
  );
  const { thigh, shank }: typeof context.body.measure = context.body.measure;
  const reach: number = thigh + shank;
  const fittedReach: number = reach - AutoMovieEngineFilmTolerance.REFINEMENT;
  const times: number[] = [trajectory.start];
  for (const { time } of trajectory.keys)
    if (time > times[times.length - 1]!) times.push(time);
  const end: number = trajectory.end ?? actionEnd;
  if (trajectory.end !== undefined && end > times[times.length - 1]!)
    times.push(end);
  const changes: IHumanChangeKey[] = [];
  let shifted: boolean = false;
  const warnings: IAutoMovieMotionError[] = [];
  for (const time of times) {
    const observed: ReturnType<typeof beneath> = beneath(
      time === actionEnd
        ? AutoMovieEngineMath.adjacentFloat64(time, false)
        : time,
    );
    if (!observed.success) return withContactWarnings(observed, { warnings });
    warnings.push(...(observed.warnings ?? []));
    const base: IAutoMovieMotionHumanPosture = observed.value;
    let root: IAutoMovieVector3 = base.root;
    if (time !== trajectory.start && time !== trajectory.end) {
      const aimed: ReturnType<NonNullable<typeof trajectory.read.observe>> = observeHumanReach(trajectory.read, base, time);
      if (!aimed.success) return withContactWarnings(aimed, { warnings });
      warnings.push(...(aimed.warnings ?? []));
      const goal: IAutoMovieVector3 = aimed.value.point;
      const hips: Record<AutoMovieHumanSide, IAutoMovieVector3> = hipsOf(
        base.root,
        humanPostureHeading(base),
        base.joints.hips,
      );
      if (AutoMovieEngineVector3.distance(hips[side], goal) > reach) {
        if (!foot.planted || plant === undefined)
          return withContactWarnings(refuseHumanMotion({
            performer: context.subject,
            kind: "base",
            axis: "shift",
            value: standing,
            reason: "a level reaching shift needs the opposite foot planted",
            fix: "plant the other foot before the leg reaches",
          }, context.offset + time, goal), { warnings });
        const reaching: IReachDisc | undefined = reachDisc(
          hips[side],
          goal,
          fittedReach,
        );
        const support: IReachDisc | undefined = reachDisc(
          hips[standing],
          foot.ankle,
          reach,
        );
        const move: IAutoMovieVector3 | undefined =
          reaching === undefined || support === undefined
            ? undefined
            : nearestInDiscs(reaching, support);
        if (move === undefined)
          return withContactWarnings(refuseHumanMotion({
            performer: context.subject,
            kind: "reach",
            axis: "shift",
            value: { time, goal },
            reason: "no level root shift keeps both ankles within reach",
            fix: "bring the goal nearer or set the supporting foot closer",
          }, context.offset + time, goal), { warnings });
        root = AutoMovieEngineVector3.add(base.root, move);
        shifted = true;
      }
    }
    changes.push({
      type: "stop",
      time,
      beneath: base,
      changed: { ...base, root },
    });
  }
  const notes: Pick<ReturnType<typeof prepareHumanReachLegShift>, "warnings"> = warnings.length ? { warnings } : {};
  if (!shifted || plant === undefined) return { ...notes, success: true, value: undefined };
  const stand: ReturnType<typeof prepareHumanLegGoal> = prepareHumanLegGoal(
    context.body,
    standing,
    foot,
    true,
  );
  for (const { changed } of changes)
    changed.limbs = { [`${standing}Leg`]: stand(changed) };
  const tracks: IAutoMovieMotionHumanPreparedTrack[] = [
    ...prepareHumanRootChange(changes, trajectory.start, end),
    ...prepareHumanLegChange(context, changes, standing, trajectory.start, end),
  ];
  return { ...notes, success: true, value: prepareHumanPart({
    tracks,
    contacts: [
      { ...plant, start: trajectory.start / actionEnd, end: end / actionEnd },
    ],
  }) };
}
