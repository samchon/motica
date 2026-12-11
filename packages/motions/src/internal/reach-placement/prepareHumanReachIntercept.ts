import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionGoal,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanIntercept,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import type { IArm } from "./prepare-human-reach-intercept/IArm";
import type { IFlight } from "./prepare-human-reach-intercept/IFlight";
import { SIDES } from "./prepare-human-reach-intercept/SIDES";
import { earliest } from "./prepare-human-reach-intercept/earliest";
import { pinned } from "./prepare-human-reach-intercept/pinned";
import { prepareArm } from "./prepare-human-reach-intercept/prepareArm";
import { read } from "./prepare-human-reach-intercept/read";
import { readHumanNumericDefault as defaulted } from "./readHumanNumericDefault";

/** Prepare the first admitted or explicitly timed hand intercept. */
export function prepareHumanReachIntercept(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanIntercept.ISolve,
): IAutoMovieResult<IAutoMovieMotionHumanIntercept.IIntercept, IAutoMovieMotionError, null> {
  const prepared = read(context, props);
  if (!prepared.success) return prepared;
  const flight: IFlight = prepared.value;
  const placed: readonly IAutoMovieMotionHumanPreparedPart[] =
    context.beneath ?? [];
  const beneath: readonly IAutoMovieMotionHumanPreparedPart[] =
    props.beneath === undefined || placed.includes(props.beneath)
      ? placed
      : [...placed, props.beneath];
  type Observation = IAutoMovieResult<IAutoMovieMotionHumanPosture | undefined, IAutoMovieMotionError, null>;
  const posture: ReturnType<typeof prepareHumanBeneathObservation> | undefined =
    beneath.length === 0 ? undefined : prepareHumanBeneathObservation({ ...context, beneath });
  let previous: number | undefined;
  let posed: Observation;
  function carriedAt(t: number): Observation {
    if (previous === t) return posed.success ? { success: true, value: posed.value } : posed;
    previous = t;
    posed = posture === undefined
      ? { success: true, value: context.carrier?.posture(t) }
      : posture(t);
    return posed;
  }
  // A catching arm meets the prop with the elbow kept bent at least the
  // defaults' margin, so it has room left to give.
  const bent: IAutoMovieMotionHumanDefault.INumbered = defaulted(
    context,
    "reach.margin",
  );
  const defaults: IAutoMovieMotionHumanDefault.IUse[] = [bent.use];
  const margin: IAutoMovieMotionGoal.IMargin = {
    type: "bend",
    least: bent.value,
  };
  const arms: IArm[] = (props.sides ?? SIDES).map(
    (side: AutoMovieHumanSide): IArm =>
      prepareArm(context, side, flight, margin, carriedAt),
  );
  const result = props.time === undefined
    ? earliest(props, flight, arms, defaults)
    : pinned(
        props.time,
        flight,
        arms,
        defaults,
        props.reachAxis === "partner" ? props.anchor : undefined,
        context.offset,
      );
  const warnings: readonly IAutoMovieMotionError[] = [...(prepared.warnings ?? []), ...(result.warnings ?? [])];
  return { ...result, ...(warnings.length === 0 ? {} : { warnings }) };
}
