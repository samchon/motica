import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionGoal,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanIntercept,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { prepareCandidates } from "./prepare-human-reach-intercept/prepareCandidates";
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
  if (props.sides?.length === 0)
    return refuseHumanMotion({
      performer: context.subject, kind: "parameter", axis: "sides", value: [],
      reason: "an interception needs at least one receiving hand",
      fix: "name a receiving side or omit sides to allow both hands",
    }, context.offset + props.start);
  const prepared: ReturnType<typeof read> = read(context, props);
  if (!prepared.success) return prepared;
  const flight: IFlight = prepared.value;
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
      prepareArm(context, side, flight, margin),
  );
  const candidates: ReturnType<typeof prepareCandidates> = prepareCandidates(context, props, flight, arms);
  const result: ReturnType<typeof earliest> = props.time === undefined
    ? earliest(props, flight, arms, candidates, defaults)
    : pinned(
        props.time,
        flight,
        candidates,
        defaults,
        props.reachAxis === "partner" ? props.anchor : undefined,
        context.offset,
      );
  const warnings: readonly IAutoMovieMotionError[] = [...(prepared.warnings ?? []), ...(result.warnings ?? [])];
  return { ...result, ...(warnings.length === 0 ? {} : { warnings }) };
}
