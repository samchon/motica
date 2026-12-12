import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanLapPrefix } from "./IHumanLapPrefix";
import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { planSitOnLap } from "./planSitOnLap";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Bind the existing bilateral lap fit to its authored contact clock. */
export function prepareBaseLap<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ILap<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IHumanLapPrefix | null> {
  const { phases, times, partner }: typeof props = props;
  const seated: number = phases.time(times.seated);
  const hold: number = phases.end - seated;
  if (seated <= 0 || hold < 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "seated",
      value: seated,
      reason: "the seated instant must follow the start and lie within the phases",
      fix: "give some time for the descent before settling",
    });
  const prepared: ReturnType<typeof planSitOnLap> = planSitOnLap({
    ...context,
    params: { partner, hold },
  });
  if (!prepared.success) {
    const prefix: typeof prepared.value = prepared.value;
    if (prefix === null || prefix.contacts.some(
      (contact: typeof prefix.contacts[number]): boolean => contact.part === "seat",
    )) return { ...prepared, value: null };
    const partial: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(prepared, context);
    return {
      ...partial,
      success: false,
      errors: partial.success ? prepared.errors : partial.errors,
      value: partial.value === null ? null : {
        ...prepareHumanPlan(partial.value), end: partial.value.end,
      },
    };
  }
  const native: IAutoMovieMotionHumanActionPlan = prepared.value;
  const errors: IAutoMovieMotionError[] = [
    ...match("commit", times.commit),
    ...match("seatContact", times.contact),
    ...match("seated", times.seated),
  ];
  if (!["leftFoot", "rightFoot"].every((part: string): boolean =>
    native.contacts.some((contact: typeof native.contacts[number]): boolean =>
      contact.part === part &&
      contact.kind === "plant" &&
      contact.start * native.end <= seated &&
      contact.end === 1,
    ),
  ))
    errors.push(...refuseHumanMotion({
      kind: "base",
      axis: "partner",
      value: partner,
      reason: "the fitted lap is too high for a sit that keeps both feet planted",
      fix: "stage the partner on a lower seat",
    }).errors);
  if (errors.length !== 0)
    return { ...prepared, success: false, value: null, errors };
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(prepared, context);
  if (!placed.success) return { ...placed, value: placed.value === null ? null : {
    ...prepareHumanPlan(placed.value), end: placed.value.end,
  } };
  return { ...placed, value: prepareHumanPlan(placed.value) };

  function match(name: string, authored: Instant | undefined): readonly IAutoMovieMotionError[] {
    if (authored === undefined) return [];
    const time: number = phases.time(authored);
    const fitted: number | undefined =
      native.events.find((event: typeof native.events[number]): boolean => event.name === name)?.time;
    if (
      fitted !== undefined &&
      Math.abs(fitted - time) <= 16 * Number.EPSILON * Math.max(1, fitted, time)
    ) return [];
    return refuseHumanMotion({
      kind: "parameter",
      axis: name,
      value: time,
      ...(fitted === undefined ? {} : {
        feasible: { kind: "range", minimum: fitted, maximum: fitted, unit: "s" },
      }),
      reason: "the authored instant differs from the bilateral lap fit on the partner's clock",
      fix: "place the instant at the fitted second",
    }).errors;
  }
}
