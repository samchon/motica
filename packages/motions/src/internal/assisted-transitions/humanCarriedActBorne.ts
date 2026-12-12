import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanCarried,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanBearing } from "../../authoring/AutoMovieMotionHumanBearing";
import type { Instant } from "./Instant";
import type { Rows } from "./Rows";
import { humanCarriedCouplingKey } from "./humanCarriedCouplingKey";
import { paired } from "./paired";
import { timed } from "./timed";
import { window } from "./window";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/*
 * The acts of a named carry, one per role: the borne person (`HumanCarried.
 * borne`) and each bearer (`HumanCarried.bearing`). Both roles lay out the same
 * phases from the same parameters, each length kept as stated, so their clocks
 * agree: the lift, the hold and the set-down inside the carry's seconds. The
 * borne body is lifted onto its bearer over the lift and set down over the
 * set-down, on its feet or laid on the floor as `down` says, and each bearer's
 * hands reach their holds over the lift and let go over the set-down, all by
 * `AutoMovieMotionHumanBearing.couple`.
 */
/**
 * The borne person's act.
 * Parameter context: The borne person's context.
 * Parameter rows: The carries' rows (`HumanCarried.CARRIES`).
 * Parameter take: The lift's seconds when unstated.
 * Returns: The act.
 * A `participant` refusal on `partner` when none or the person itself is
 * named; a `parameter` refusal on `with` for a second helper on a carry with
 * no other side, and on the times as `phases` refuses; the couple's refusals.
 */
export function humanCarriedActBorne(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCarried.IBorne>,
  rows: Rows,
  take: number,
): IAutoMovieResult<IAutoMovieMotionHumanAuthoring.IPrepareResult, IAutoMovieMotionError, null> {
  const params: IAutoMovieMotionHumanCarried.IBorne = context.params;
  const by: string | undefined = params.partner;
  if (by === undefined || by === context.subject)
    return humanValidationFailure(context, [{
      kind: "participant",
      axis: "partner",
      value: by ?? null,
      reason:
        by === undefined
          ? "a carried person rests on a bearer, and none is named"
          : "a person is carried by someone else",
      fix: "name the performer who carries this one",
    }]);
  const carry: IAutoMovieMotionHumanCarried.Carry =
    params.carry ?? "piggyback";
  const pairedCarry: ReturnType<typeof paired> | undefined =
    params.with === undefined ? undefined : paired(carry, params.with, "with");
  if (pairedCarry?.success === false) return pairedCarry;
  const other: IAutoMovieMotionHumanCarried.Carry | undefined = pairedCarry?.value;
  const clock: ReturnType<typeof timed> = timed(
    context,
    params,
    take,
  );
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<Instant> = clock.value;
  const value: IAutoMovieMotionHumanAuthoring.IPrepareResult = {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanBearing.couple(context, {
        role: "borne",
        partners: {
          bearer: by,
          borne: context.subject,
          ...(params.with === undefined ? {} : { second: params.with }),
        },
        key: humanCarriedCouplingKey(carry, rows),
        ...(other === undefined
          ? {}
          : { secondKey: humanCarriedCouplingKey(other, rows) }),
        ...(params.mass === undefined ? {} : { extra: params.mass }),
        ...window(phases),
        ...(params.down === undefined ? {} : { down: params.down }),
      }),
    ],
  };
  return { ...clock, value };
}
