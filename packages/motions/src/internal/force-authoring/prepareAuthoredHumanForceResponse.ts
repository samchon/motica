import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanForce,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareReadHumanStanceObservation } from "../foot-support/prepareReadHumanStanceObservation";
import type { IHumanForceExchangeAnswer } from "../force-exchange/IHumanForceExchangeAnswer";
import { prepareHumanForceExchangeAnswer } from "../force-exchange/prepareHumanForceExchangeAnswer";
import type { IHumanChangeKey } from "../prepared-tracks/IHumanChangeKey";
import { prepareHumanChange } from "../prepared-tracks/prepareHumanChange";
import type { IInfluenceKeyTime } from "../trunk-authoring/IInfluenceKeyTime";
import { influenceKeyTimes } from "../trunk-authoring/influenceKeyTimes";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/** A pulled body's answer to the sustained forces on it. */
export function prepareAuthoredHumanForceResponse<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanForce.IRespond<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const start: number = props.phases.time(props.start);
  const end: number = props.phases.time(props.end);
  const answer: ReturnType<typeof prepareHumanForceExchangeAnswer> = prepareHumanForceExchangeAnswer(
    context,
    start,
    props.outcome,
  );
  if (!answer.success) return answer;
  const answered: IHumanForceExchangeAnswer = answer.value;
  const decisive: number =
    answered.outcome === "resist"
      ? Math.min(answered.braced, end - start)
      : answered.broken;
  if (start + decisive > end)
    return { ...answer, ...humanValidationFailure(context, [{
      kind: "parameter",
      axis: "to",
      value: props.end,
      feasible: {
        kind: "range",
        minimum: start + decisive,
        maximum: null,
        unit: "s",
      },
      reason: `the base breaks at ${(start + decisive).toFixed(3)} s, after the answer ends at ${end.toFixed(3)} s`,
      fix: "end the answer at or after the break",
    }], end) };
  // The answer is read on the body beneath at each key, the feet it
  // stands on kept, and rides that body as a change between keys.
  const decided: number = start + decisive;
  const stance: ReturnType<typeof prepareReadHumanStanceObservation> =
    prepareReadHumanStanceObservation(context);
  const times: readonly IInfluenceKeyTime[] = [
        ...influenceKeyTimes(
          { start: start, end: decided, rise: 0, fall: 0, peak: 1 },
          true,
        ),
        ...influenceKeyTimes(
          { start: decided, end: end, rise: 0, fall: 0, peak: 1 },
          true,
        ).slice(1),
      ];
  const keys: IHumanChangeKey[] = [];
  const warnings: IAutoMovieMotionError[] = [...(answer.warnings ?? [])];
  const errors: IAutoMovieMotionError[] = [];
  for (const key of times) {
    const placed: ReturnType<typeof stance> = stance(key.time);
    warnings.push(...(placed.warnings ?? []));
    if (!placed.success) {
      errors.push(...placed.errors);
      continue;
    }
    const beneath: IAutoMovieMotionHumanPosture = placed.value;
    keys.push({ ...key, beneath, changed: answered.move(beneath, key.time - start) });
  }
  if (errors.length !== 0) return { success: false, value: null, errors, warnings };
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: prepareHumanChange(context, keys, start, end),
    events: [
      {
        name: answered.outcome === "resist" ? "braced" : "kuzushi",
        time: decided,
      },
    ],
  });
  return warnings.length === 0 ? { success: true, value } : { success: true, value, warnings };
}
