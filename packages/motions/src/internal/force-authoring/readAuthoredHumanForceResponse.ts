import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanForce,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanForceExchangeAnswer } from "../force-exchange/IHumanForceExchangeAnswer";
import { prepareHumanForceExchangeAnswer } from "../force-exchange/prepareHumanForceExchangeAnswer";
import { prepareHumanForceExchangeThrown } from "../force-exchange/prepareHumanForceExchangeThrown";

/**
 * A pulled body's answer read before it is planned, so a law sizes its
 * phases on the mechanics: the outcome, the pull's onset, when the
 * counter-lean is full, when the base breaks and, with a fulcrum, when the
 * thrown body leaves it and lands; seconds since `from`.
 */
export function readAuthoredHumanForceResponse(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanForce.IResponseProps,
): IAutoMovieResult<IAutoMovieMotionHumanForce.IResponse, IAutoMovieMotionError, IAutoMovieMotionHumanForce.IResponse | null> {
  const answer: ReturnType<typeof prepareHumanForceExchangeAnswer> =
    prepareHumanForceExchangeAnswer(
    context,
    props.start,
    props.pivot === undefined ? props.outcome : "drawn",
    );
  if (!answer.success) return answer;
  const answered: IHumanForceExchangeAnswer = answer.value;
  const read: IAutoMovieMotionHumanForce.IResponse = {
    outcome: answered.outcome,
    start: answered.onset,
    ends: answered.onset + answered.span,
    braced: answered.braced,
    broken: answered.broken,
  };
  if (props.pivot === undefined) return { ...answer, value: read };
  const thrown: ReturnType<typeof prepareHumanForceExchangeThrown> = prepareHumanForceExchangeThrown(
    context,
    answered,
    props.pivot,
    props.start,
  );
  const warnings: readonly IAutoMovieMotionError[] = [...(answer.warnings ?? []), ...(thrown.warnings ?? [])];
  const notices: Pick<ReturnType<typeof readAuthoredHumanForceResponse>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!thrown.success)
    return { ...thrown, ...notices, value: thrown.value === null ? read : { ...read, release: answered.broken + thrown.value.release } };
  return { ...thrown, ...notices, value: {
    ...read,
    release: answered.broken + thrown.value.release,
    land: answered.broken + thrown.value.end,
  } };
}
