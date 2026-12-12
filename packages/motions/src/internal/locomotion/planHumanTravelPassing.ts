import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { prepareHumanTravelArrived as prepareArrived } from "./prepareHumanTravelArrived";
import { prepareHumanTravelPosture as prepareTravelPosture } from "./prepareHumanTravelPosture";
import { preparePlanHumanRoute } from "./preparePlanHumanRoute";
import { placeHumanTravelLeg } from "./placeHumanTravelLeg";
import { prepareStand } from "./prepareStand";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * A travel that stands on a frame at an instant (`ITravel.pass`): the entry
 * held until `from`, the first leg's walk, its arrival held still until
 * `pass.at`, the second leg's walk from there, and a quiet stand from its
 * arrival. Each leg's events and contact windows move with it; a numbered
 * event of the second leg continues the first's count, and the first leg's
 * unnumbered events the second repeats (`lastFootfall`, `arrive`) are the
 * second's alone. A foot planted at the first leg's end stays planted to
 * `pass.at`, and one planted at the second's start from it.
 */
export function planHumanTravelPassing<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ITravel<Instant>,
  pass: IAutoMovieMotionHumanBase.IPass<Instant>,
): IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, IHumanPlan | null> {
  const start: number = props.phases.time(props.start);
  const at: number = props.phases.time(pass.time);
  const end: number = props.phases.time(props.end);
  const walks: ReturnType<ReturnType<typeof preparePlanHumanRoute>> = preparePlanHumanRoute(context, {
    ...props,
    pass: pass.target,
  })(start, (): number => at - start);
  if (!walks.success && walks.value === null) return { ...walks, value: null };
  const [firstLeg, secondLeg] = walks.value!;
  if (firstLeg === undefined) throw new Error("A prepared passing route must retain its first leg.");
  const first: IHumanPlan = firstLeg.plan;
  const one: number = first.end;
  const duration: number = props.phases.end;
  if (at - start < one - 1e-9) {
    const timing: IAutoMovieResult.IFailure<null, IAutoMovieMotionError> = humanValidationFailure(context, [{
      kind: "parameter",
      axis: "pass.at",
      value: pass.time,
      feasible: null,
      reason: `the walk to the passed frame takes ${one.toFixed(3)} s, but "${String(pass.time)}" falls ${(at - start).toFixed(3)} s after "${String(props.start)}"`,
      fix: "pass the frame later, or size its phase by AutoMovieMotionHumanBase.route with pass (its first leg)",
    }], at);
    return failed(null, timing.errors);
  }
  if (secondLeg === undefined) {
    if (walks.success) throw new Error("An admitted passing route must have both legs.");
    const placed: ReturnType<typeof placeHumanTravelLeg> =
      placeHumanTravelLeg(context, first, start, duration, firstLeg.complete, false, at);
    return failed(placed.value, placed.success ? [] : placed.errors, placed.warnings);
  }
  const second: IHumanPlan = secondLeg.plan;
  const two: number = second.end;
  if (end - at < two - 1e-9) {
    const timing: IAutoMovieResult.IFailure<null, IAutoMovieMotionError> = humanValidationFailure(context, [{
      kind: "parameter",
      axis: "to",
      value: props.end,
      feasible: null,
      reason: `the walk on from the passed frame takes ${two.toFixed(3)} s, but "${String(props.end)}" falls ${(end - at).toFixed(3)} s after "${String(pass.time)}"`,
      fix: "arrive later, or size its phase by AutoMovieMotionHumanBase.route with pass (its second leg)",
    }], end);
    const placed: ReturnType<typeof placeHumanTravelLeg> =
      placeHumanTravelLeg(context, first, start, duration, true, false, at);
    return failed(placed.value, placed.success ? timing.errors : [...timing.errors, ...placed.errors], placed.warnings);
  }
  const arrival: number = at + two;
  const rest: number = duration - arrival;
  const held: IAutoMovieMotionHumanPosture = first.posture(one);
  const rested: ReturnType<ReturnType<typeof prepareStand>> | undefined =
    secondLeg.complete && rest > 0
      ? prepareStand({
          ...context,
          offset: context.offset + arrival,
          entry: prepareArrived(context)(second.posture(two)),
          params: {},
        })(rest)
      : undefined;
  const settled: IAutoMovieMotionHumanActionPlan | undefined = rested?.value ?? undefined;
  const admitted: number =
    secondLeg.complete && rested?.success !== false ? duration : arrival;
  // A leg's ratio as a ratio of the act.
  function leg(opening: number, length: number): (ratio: number) => number {
    return (ratio: number): number => (opening + ratio * length) / duration;
  }
  const early: (ratio: number) => number = leg(start, one);
  const late: (ratio: number) => number = leg(at, two);
  const NUMBERED: RegExp = /^(.*?)(\d+)$/;
  // The last number the first leg gave an event of a stem.
  function counted(stem: string): number {
    return first.events.reduce(
      (most: number, event: IAutoMovieMotionEvent): number => {
        const numbered: RegExpExecArray | null = NUMBERED.exec(event.name);
        return numbered?.[1] === stem
          ? Math.max(most, Number(numbered[2]))
          : most;
      },
      0,
    );
  }
  const repeated: readonly string[] = second.events
    .map((event: IAutoMovieMotionEvent): string => event.name)
    .filter((name: string): boolean => !NUMBERED.test(name));
  const variations: NonNullable<IHumanPlan["variations"]> = [
    ...(first.variations ?? []),
    ...(second.variations ?? []),
    ...(settled?.variations ?? []),
  ];
  const defaults: NonNullable<IHumanPlan["defaults"]> = [
    ...(first.defaults ?? []),
    ...(second.defaults ?? []),
  ];
  const value: IHumanPlan = {
    end: admitted,
    events: [
      ...first.events
        .filter(
          (event: IAutoMovieMotionEvent): boolean =>
            event.name !== "arrive" && !repeated.includes(event.name),
        )
        .map(
          (event: IAutoMovieMotionEvent): IAutoMovieMotionEvent => ({
            ...event,
            time: start + event.time,
          }),
        ),
      ...second.events.filter(
        (event: IAutoMovieMotionEvent): boolean => secondLeg.complete || event.name !== "arrive",
      ).map(
        (event: IAutoMovieMotionEvent): IAutoMovieMotionEvent => {
          const numbered: RegExpExecArray | null = NUMBERED.exec(event.name);
          return {
            ...event,
            name:
              numbered === null
                ? event.name
                : `${numbered[1]}${Number(numbered[2]) + counted(numbered[1]!)}`,
            time: at + event.time,
          };
        },
      ),
    ],
    contacts: [
      ...first.contacts.map(
        (
          window: IAutoMovieMotionHumanContactWindow,
        ): IAutoMovieMotionHumanContactWindow => ({
          ...window,
          start: window.start <= 0 ? 0 : early(window.start),
          end: window.end >= 1 ? at / duration : early(window.end),
        }),
      ),
      ...second.contacts.map(
        (
          window: IAutoMovieMotionHumanContactWindow,
        ): IAutoMovieMotionHumanContactWindow => ({
          ...window,
          start: window.start <= 0 ? at / duration : late(window.start),
          end: secondLeg.complete && window.end >= 1 ? admitted / duration : late(window.end),
        }),
      ),
    ],
    ...(second.base === undefined && !secondLeg.complete ? {} : { base: second.base ?? { kind: "standing" } }),
    ...(defaults.length === 0 ? {} : { defaults }),
    ...(variations.length === 0 ? {} : { variations }),
    ...prepareTravelPosture(
      context.entry.posture,
      [
        { start, end: start + one, plan: first, held },
        { start: at, end: arrival, plan: second },
      ],
      settled === undefined
        ? undefined
        : { start: arrival, end: duration, plan: settled },
    ),
  };
  if (rested?.success === false) return failed(value, rested.errors, rested.warnings);
  return {
    ...walks,
    value,
    ...(rested?.warnings === undefined ? {} : { warnings: [...(walks.warnings ?? []), ...rested.warnings] }),
  };

  function failed(
    value: IHumanPlan | null,
    errors: readonly IAutoMovieMotionError[],
    additional?: readonly IAutoMovieMotionError[],
  ): IAutoMovieResult.IFailure<IHumanPlan | null, IAutoMovieMotionError> {
    const warnings: readonly IAutoMovieMotionError[] = [...(walks.warnings ?? []), ...(additional ?? [])];
    return {
      success: false,
      value,
      errors: walks.success ? errors : [...walks.errors, ...errors],
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  }
}
