import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { prepareBasePhaseSupport } from "../phase-clock/prepareBasePhaseSupport";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  prepareLiveHumanLegGoal as prepareHumanLegGoal,
} from "../pool-transitions/prepareLiveHumanLegGoal";
import { prepareHipJoints } from "../rider-placement/equestrian/prepareHipJoints";
import { band as sitPlaceBand } from "../vehicle-transfers/sit-place/band";
import type { IHumanLimbKey } from "./IHumanLimbKey";
import { prepareHumanLimbTrackResult } from "./prepareHumanLimbTrackResult";
import { prepareHumanRootTrack } from "./prepareHumanRootTrack";

/**
 * Prepare the planted part of the curtsy in everyday/internal/curtsy.ts.
 *
 * The crossed stance is already in the entry. Its constant ankle positions
 * and the two knee ranges bound the vertical pelvis path in closed form.
 */
export function prepareBaseDip<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IDip<Instant>,
  entered: IAutoMovieMotionHumanPreparedPart,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { phases, times }: IAutoMovieMotionHumanBase.IDip<Instant> = props;
  const start: number = phases.time(times.start);
  const deepest: number = phases.time(times.deepest);
  const end: number = phases.time(times.end);
  if (start < 0 || deepest <= start || end <= deepest || phases.end < end)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "times",
      value: { start, deepest, end },
      reason: "the descent and return each need positive time",
      fix: "order the three instants within the phases",
    }]);
  const range: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("depth", props.depth, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "m",
  });
  if (!range.success) return humanValidationFailure(context, range.errors);
  const depth: number = range.value;
  const supports: ReturnType<typeof prepareBasePhaseSupport> =
    prepareBasePhaseSupport(context, phases.end);
  if (!supports.success) return supports;
  const plants: typeof supports.value = supports.value;
  const { body, entry }: IAutoMovieMotionHumanActionContext = context;
  const opening: IAutoMovieVector3 = entry.pose.root?.translation ?? entry.posture.root;
  const rotation: IAutoMovieQuaternion =
    entry.pose.root?.rotation ?? humanPostureHeading(entry.posture);
  const hips: ReturnType<ReturnType<typeof prepareHipJoints>> =
    prepareHipJoints(body)(opening, rotation, entry.posture.joints.hips);
  const maximum: number = Math.min(limit("left"), limit("right"));
  const lowered: IAutoMovieVector3 = { ...opening, y: opening.y - depth };
  if (depth > maximum + AutoMovieEngineFilmTolerance.REFINEMENT)
    return withContactWarnings(humanValidationFailure(context, [{
      kind: "reach",
      axis: "depth",
      value: depth,
      feasible: { kind: "range", minimum: 0, maximum, unit: "m" },
      reason: "the pelvis would descend beyond the planted knees' flexion range",
      fix: "dip less or narrow the stance",
    }], deepest, lowered), supports);
  const keys = [
    { time: start, root: opening },
    { time: deepest, root: lowered },
    { time: end, root: opening },
  ] as const;
  const poses: readonly IAutoMoviePose[] = keys.map(
    ({ root }): IAutoMoviePose => ({
      ...entry.pose,
      root: AutoMovieEngineTransform.of(root, rotation),
    }),
  );
  const window = { start, end };
  const left: ReturnType<typeof leg> = leg("left");
  if (!left.success) return withContactWarnings(left, supports);
  const right: ReturnType<typeof leg> = leg("right");
  if (!right.success) return withContactWarnings(right, supports, left);
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    ...entered,
    tracks: [
      ...entered.tracks,
      prepareHumanRootTrack({
        ...window,
        position: keys.map(({ time, root }) => ({
          type: "stop",
          time,
          value: root,
        })),
        rotation: [{ type: "stop", time: start, value: rotation }],
      }),
      left.value,
      right.value,
    ],
    contacts: [
      ...entered.contacts.filter(({ part }): boolean => part !== "leftFoot" && part !== "rightFoot"),
      plant("left"),
      plant("right"),
    ],
    events: [
      { name: "deepest", time: deepest },
      { name: "upright", time: end },
    ],
  });

  return withContactWarnings({ success: true, value }, supports, left, right);

  function limit(side: AutoMovieHumanSide): number {
    const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      hips[side],
      entry.feet[side].ankle,
    );
    const [least] = sitPlaceBand(body, side);
    const squared: number = offset.x * offset.x + offset.z * offset.z;
    return Math.max(
      0,
      offset.y - Math.sqrt(Math.max(0, least * least - squared)),
    );
  }

  function leg(side: AutoMovieHumanSide): ReturnType<typeof prepareHumanLimbTrackResult> {
    const foot: IAutoMovieMotionHumanEntryState.IFoot = entry.feet[side];
    const goal: ReturnType<typeof prepareHumanLegGoal> = prepareHumanLegGoal(
      body,
      side,
    );
    return prepareHumanLimbTrackResult({
        ...window,
        body,
        limb: `${side}Leg`,
        command: "AutoMovieMotionHumanBase.dip",
        ...(context.work === undefined ? {} : { work: context.work }),
        keys: keys.map(
          ({ time, root }, index): IHumanLimbKey => ({
            type: "stop",
            time,
            pose: poses[index]!,
            goal: {
              ...goal({ root, yaw: entry.posture.yaw }, foot, false),
              rotation: foot.rotation,
              reach: "exact",
            },
          }),
        ),
      });
  }

  function plant(side: AutoMovieHumanSide): IAutoMovieMotionHumanPreparedPart["contacts"][number] {
    const part = `${side}Foot` as const;
    const saved = entered.contacts.find(
      (contact): boolean => contact.part === part,
    );
    return {
      ...saved,
      part,
      kind: "plant",
      start: 0,
      end: 1,
      support: plants[side],
    };
  }
}
