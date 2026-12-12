import type {
  AutoMovieHumanLimb,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanActionPlan } from "../action-preparation/readHumanActionPlan";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { trajectoryArmGoal } from "../arm-placement/trajectoryArmGoal";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import {
  prepareReadHumanArmBeneath,
} from "./prepareReadHumanArmBeneath";

/** Prepare the arm trajectory for a live goal written by the underlying part. */
export function prepareHumanTracedArmTrajectory(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.ITracedGoal,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError> {
  const left: boolean = props.side === "left";
  const limb: AutoMovieHumanLimb = left ? "leftArm" : "rightArm";
  const spanEnd: number = [props.span, ...(props.transports ?? [])].at(-1)!.end;
  const over: IAutoMovieMotionHumanActionContext = {
    ...context,
    beneath: [...(context.beneath ?? []), props.part],
  };
  const lower: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(over);
  const held: ReturnType<typeof prepareReadHumanArmBeneath> = prepareReadHumanArmBeneath(over, props.side);
  const ready: number = props.span.ready;
  const opening: ReturnType<typeof lower> = lower(ready);
  if (!opening.success) return { ...opening, value: props.part };
  const target: ReturnType<typeof held> = held(opening.value, ready);
  const warnings: IAutoMovieMotionError[] = [...(opening.warnings ?? []), ...(target.warnings ?? [])];
  if (!target.success) return { ...target, warnings, value: props.part };
  const entry: IAutoMovieMotionHumanPosture = opening.value;
  const first: IAutoMovieHumanLimbGoal = target.value;
  const errors: IAutoMovieMotionError[] = [];
  // The solver asks for raw postures. Its admitted opening anchors the trial
  // until it returns. A refused trial leaves the original part untouched.
  let preparing: boolean = true;
  let lost: boolean = false;
  function notice(finding: IAutoMovieMotionError): void {
    if (!preparing || lost) return;
    if (finding.severity === "warning") warnings.push(finding);
    else errors.push(finding);
  }
  function read(t: number): IAutoMovieMotionHumanPosture {
    if (t === ready || lost) return entry;
    const observed: ReturnType<typeof lower> = lower(t);
    if (preparing && observed.warnings !== undefined) warnings.push(...observed.warnings);
    if (observed.success) return observed.value;
    if (!preparing) throw new Error("A prepared arm lost its supporting posture.", { cause: observed });
    lost = true;
    errors.push(...observed.errors);
    return entry;
  }
  function aimed(posture: IAutoMovieMotionHumanPosture, t: number): IAutoMovieHumanLimbGoal {
    if (t === ready || lost) return first;
    const observed: ReturnType<typeof held> = held(posture, t);
    if (preparing && observed.warnings !== undefined) warnings.push(...observed.warnings);
    if (observed.success) return observed.value;
    if (!preparing) throw new Error("A prepared arm lost its admitted goal.", { cause: observed });
    lost = true;
    errors.push(...observed.errors);
    return first;
  }
  const end: number = Math.max(
    spanEnd,
    ...props.part.tracks.map(
      (track: IAutoMovieMotionHumanPreparedTrack): number =>
        track.end === Infinity ? spanEnd : track.end,
    ),
  );
  // The prepared tracks already place the actual arm. Start a later
  // transport on those displayed joints instead of refitting its earlier
  // goals and choosing a different elbow on the seam.
  const base: IAutoMovieMotionHumanActionPlan = {
    end,
    events: [...props.part.events],
    contacts: [],
    posture: read,
  };
  const start: number = props.span.start;
  const placed: ReturnType<typeof readHumanValidation<ReturnType<typeof readHumanActionPlan>>> = readHumanValidation(
    context,
    (): ReturnType<typeof readHumanActionPlan> => readHumanActionPlan(
      trajectoryArmGoal({
        context: { ...context, notice },
        base,
        plan: {
          ...base,
          posture: (t: number): IAutoMovieMotionHumanPosture => {
            const posture: IAutoMovieMotionHumanPosture = read(t);
            const goal: IAutoMovieHumanLimbGoal = aimed(posture, t);
            return {
              ...posture,
              limbs: left ? { leftArm: goal } : { rightArm: goal },
            };
          },
        },
        side: props.side,
        span: props.span,
        ...(props.rest === undefined ? {} : { rest: props.rest }),
        ...(props.transports === undefined
          ? {}
          : { transports: props.transports }),
        ...(props.after === undefined ? {} : { after: props.after }),
      }),
      context,
    ),
    start,
  );
  preparing = false;
  const traced: ReturnType<typeof readHumanActionPlan> = placed.success ? placed.value : placed;
  if (!lost) {
    if (traced.warnings !== undefined) warnings.push(...traced.warnings);
    if (!traced.success)
      for (const error of traced.errors)
        if (!errors.includes(error)) errors.push(error);
  }
  const notes: Pick<typeof traced, "warnings"> = warnings.length ? { warnings } : {};
  if (errors.length !== 0) return { success: false, value: props.part, errors, ...notes };
  if (!traced.success) return { ...traced, value: props.part, ...notes };
  const finish: number = props.after === "angles" ? end : spanEnd;
  // The original limb track closes after posture tracks in playback. Keep
  // it only on the portions the planned trajectory does not write.
  const tracks: readonly IAutoMovieMotionHumanPreparedTrack[] =
    props.part.tracks.flatMap((track: IAutoMovieMotionHumanPreparedTrack): IAutoMovieMotionHumanPreparedTrack[] => {
      if (track.type !== "limb" || track.limb !== limb || track.end <= start || track.start >= finish)
        return [track];
      return [
        ...(track.start < start ? [{ ...track, end: start }] : []),
        ...(track.end > finish ? [{ ...track, start: finish }] : []),
      ];
    });
  return {
    ...traced,
    ...notes,
    value: joinHumanParts([
      { ...props.part, tracks },
      prepareHumanPlan(
        { ...traced.value, events: [], contacts: [], hands: [props.side] },
        {
          name: `trajectory.${limb}`,
          channels: [limb],
          start,
          end: finish,
        },
      ),
    ]),
  };
}
