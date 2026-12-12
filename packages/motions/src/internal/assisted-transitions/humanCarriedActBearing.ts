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
import { HUMAN_CARRIED_COUPLING_FIRST } from "./HUMAN_CARRIED_COUPLING_FIRST";
import type { Instant } from "./Instant";
import type { Rows } from "./Rows";
import { humanCarriedCouplingKey } from "./humanCarriedCouplingKey";
import { paired } from "./paired";
import { timed } from "./timed";
import { window } from "./window";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * A bearer's act: the first bearer's, or the second helper's when its carry
 * is the other side of the first's.
 * Parameter context: The bearer's context.
 * Parameter rows: The carries' rows (`HumanCarried.CARRIES`).
 * Parameter take: The lift's seconds when unstated.
 * Returns: The act.
 * A `parameter` refusal on `of` when no person carried is named, and on the
 * times as `phases` refuses; the couple's refusals.
 */
export function humanCarriedActBearing(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCarried.IBearing>,
  rows: Rows,
  take: number,
): IAutoMovieResult<IAutoMovieMotionHumanAuthoring.IPrepareResult, IAutoMovieMotionError, null> {
  const params: IAutoMovieMotionHumanCarried.IBearing = context.params;
  const of: string | undefined = params.of;
  if (of === undefined)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "of",
      value: null,
      reason:
        "a bearer's hands hold the person carried, and no person carried is named",
      fix: "name the performer this one carries",
    }]);
  const carry: IAutoMovieMotionHumanCarried.Carry =
    params.carry ?? "piggyback";
  // With two helpers, the one whose carry is the other side of a paired
  // carry is the second; the key is the first's.
  const first: IAutoMovieMotionHumanCarried.Carry | undefined =
    params.beside === undefined
      ? undefined
      : HUMAN_CARRIED_COUPLING_FIRST[carry];
  const lead: IAutoMovieMotionHumanCarried.Carry = first ?? carry;
  const pairedCarry: ReturnType<typeof paired> | undefined =
    params.beside === undefined
      ? undefined
      : paired(lead, params.beside, "beside");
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
        role: first === undefined ? "bearer" : "second",
        partners:
          params.beside === undefined
            ? { bearer: context.subject, borne: of }
            : first === undefined
              ? { bearer: context.subject, borne: of, second: params.beside }
              : { bearer: params.beside, borne: of, second: context.subject },
        key: humanCarriedCouplingKey(lead, rows),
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
