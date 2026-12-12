import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBrace,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { admitExpectedHumanBase } from "../entry-support/expectHumanBase";
import { prepareBrace } from "../floor-support/bracing/prepareBrace";
import { createHumanRangeRefusal } from "../human-refusal-diagnostics/createHumanRangeRefusal";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { fromClock as humanPhysicsFromClock } from "../law/human-physics/fromClock";
import { prepareBaseBracePalms } from "../material-contact/geometry/prepareBaseBracePalms";

/**
 * Step into a wide, lowered stance with the palms raised toward the force.
 */
export function baseBrace<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IBrace<Instant>,
  anticipation: Pick<
    IAutoMovieMotionHumanBrace.IParams,
    "target" | "balance"
  >,
): IAutoMovieResult<
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedPart | null
> {
  const entry: ReturnType<typeof admitExpectedHumanBase> =
    admitExpectedHumanBase(context, "standing");
  if (!entry.success) return entry;
  const set: number = props.phases.time(props.time);
  if (!(set > 0))
    return createHumanRangeRefusal(
      "time",
      set,
      { kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum" },
      (finding) => humanValidationFailure(context, [finding]),
    );
  const window: IAutoMovieMotionHumanBalance.Window = humanPhysicsFromClock(
    anticipation,
    {},
    context.offset,
    props.phases,
    context.time,
    context.notice,
  );
  const palms: ReturnType<typeof prepareBaseBracePalms> | undefined =
    props.palms === undefined
      ? undefined
      : prepareBaseBracePalms(
          context,
          props.phases,
          props.time,
          props.palms,
          set,
          window,
        );
  if (palms?.success === false) return palms;
  const stance: ReturnType<typeof prepareBrace> = prepareBrace(context, {
    end: props.phases.end,
    set,
    kind: props.kind,
    toward: anticipation.target,
    ...(anticipation.balance === undefined ? {} : { balanceWindow: window }),
  });
  if (!stance.success) return withContactWarnings(stance, palms);
  const base: IAutoMovieMotionHumanPreparedPart = prepareHumanPlan({
    ...stance.value,
    events: [{ name: "set", time: set }],
  });
  if (palms === undefined) return { ...stance, value: base };
  const fitted: ReturnType<typeof palms.value> = palms.value(base);
  const warnings: readonly IAutoMovieMotionError[] = [
    ...(palms.warnings ?? []), ...(stance.warnings ?? []), ...(fitted.warnings ?? []),
  ];
  return warnings.length === 0 ? fitted : { ...fitted, warnings };
}
