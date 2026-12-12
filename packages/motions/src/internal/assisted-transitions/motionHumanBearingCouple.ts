import type {
  IAutoMovieMotionCoupling,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBearing,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import type { CastRole } from "./motion-human-bearing-couple/CastRole";
import type { ICast } from "./motion-human-bearing-couple/ICast";
import type { ICoupled } from "./motion-human-bearing-couple/ICoupled";
import type { IMember } from "./motion-human-bearing-couple/IMember";
import type { IMembers } from "./motion-human-bearing-couple/IMembers";
import type { IWindow } from "./motion-human-bearing-couple/IWindow";
import { bearer } from "./motion-human-bearing-couple/bearer";
import { borne } from "./motion-human-bearing-couple/borne";
import { clasps } from "./motion-human-bearing-couple/clasps";
import { kind } from "./motion-human-bearing-couple/kind";
import { ordered } from "./motion-human-bearing-couple/ordered";
import { prepareWeight } from "./motion-human-bearing-couple/prepareWeight";
import { reader } from "./motion-human-bearing-couple/reader";
import { rested } from "./motion-human-bearing-couple/rested";
import { seated } from "./motion-human-bearing-couple/seated";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * One role of a body borne on others, the body of
 * `AutoMovieMotionHumanBearing.couple`.
 *
 * The group is solved once through the performance's meeting record, whose key
 * names the coupling's key and the whole cast, so whichever role plans first,
 * every role reads one coupling (`humanCarriedCouplingCoupleCouple`). The
 * role's motion is planned once on it and read by the second. The borne part
 * rides the first bearer's resting bone at the key offset, read live
 * at every second; a bearer's part lays each holding palm on its held region in
 * that bone's frame, shapes the hand, and for a lone bearer takes the key
 * stance and tips by the pair's balance.
 * Parameter context: The occurrence's context.
 * Parameter props: The role, the performers, the keys, the extra load and the
 * window.
 * Returns: The role's part.
 * As `AutoMovieMotionHumanBearing.couple` refuses.
 */
export function motionHumanBearingCouple<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBearing.ICouple<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { role, partners } = props;
  const own: string | undefined =
    role === "bearer"
      ? partners.bearer
      : role === "borne"
        ? partners.borne
        : partners.second;
  if (own !== context.subject)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: `partners.${role}`,
      value: own ?? null,
      feasible: { kind: "alternatives", values: [context.subject] },
      reason: `this law performs the ${role}, but the ${role} named is ${own === undefined ? "nobody" : `"${own}"`}`,
      fix: `name this performer as the ${role}`,
    }]);
  if ((partners.second === undefined) !== (props.secondKey === undefined))
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: partners.second === undefined ? "partners.second" : "secondKey",
      value: partners.second ?? null,
      reason:
        partners.second === undefined
          ? "a second key is given but no second helper"
          : "a second helper is named but no key on it",
      fix: "give a second helper and its key together, or neither",
    }]);
  const leadHands: ReturnType<typeof clasps> = clasps(props.key, "bearer", partners.second !== undefined, "key", context.offset);
  if (!leadHands.success) return leadHands;
  const secondHands: ReturnType<typeof clasps> | undefined = props.secondKey === undefined
    ? undefined : clasps(props.secondKey, "second", true, "secondKey", context.offset);
  if (secondHands?.success === false) return secondHands;
  const leadRest: ReturnType<typeof rested> = rested(props.key, "key", context.offset);
  if (!leadRest.success) return leadRest;
  const secondRest: ReturnType<typeof rested> | undefined = props.secondKey === undefined
    ? undefined : rested(props.secondKey, "secondKey", context.offset);
  if (secondRest?.success === false) return secondRest;
  // A hand seat places its locked palms at the hands' carrying reach, the
  // elbow raised by the carrying flexion every carry shares.
  const elbow: IAutoMovieMotionHumanDefault.INumbered | undefined =
    seated(props.key).length > 0 ||
    (props.secondKey !== undefined && seated(props.secondKey).length > 0)
      ? AutoMovieMotionHumanDefaults.number(context, { key: "carry.elbow" })
      : undefined;

  // The window: the hands leave at `reach`, hold from `start` to `end`, and are
  // back at `back`.
  const reach: Instant = props.reach ?? props.start;
  const back: Instant = props.back ?? props.end;
  const at: IWindow = {
    reach: props.phases.time(reach),
    start: props.phases.time(props.start),
    end: props.phases.time(props.end),
    back: props.phases.time(back),
  };
  const window: ReturnType<typeof ordered> = ordered(at, context.offset);
  if (!window.success) return window;

  // Every role reads one coupling: the first role planned solves it.
  const cast: readonly ICast[] = [
    { role: "bearer", subject: partners.bearer },
    { role: "borne", subject: partners.borne },
    ...(partners.second === undefined
      ? []
      : [{ role: "second", subject: partners.second } as const]),
  ];
  const others: readonly ICast[] = cast.filter(
    (other: ICast): boolean => other.role !== role,
  );
  const bound: Partial<Record<CastRole, IMember>> = {};
  for (const { role: member, subject } of cast) {
    if (member === role) bound[member] = { body: context.body };
    else {
      const read: ReturnType<typeof reader> = reader(context, member, subject);
      if (!read.success) return read;
      bound[member] = { body: read.value.body, reader: read.value };
    }
  }
  const members: IMembers = {
    bearer: bound.bearer!,
    borne: bound.borne!,
    second: bound.second,
  };
  const meeting: ReturnType<typeof context.meeting> = context.meeting(kind(props, cast, elbow?.value ?? 0), role, others);
  if (!meeting.success)
    return { ...meeting, value: null, errors: meeting.errors.map(relabel) };
  const coupling: IAutoMovieMotionCoupling | undefined = meeting.value.coupling;
  if (coupling === undefined)
    return humanValidationFailure(context, [{
      kind: "participant",
      axis: "partners",
      value: partners,
      reason: "the bearing meeting is not solid, so no body rests on another",
      fix: "place every named performer in the scene at the action's start",
    }]);

  const end: number = props.phases.end;
  const made: ReturnType<typeof bearer> =
    role === "borne"
      ? borne(context, props, coupling, at, end, members)
      : bearer(
          context,
          props,
          coupling,
          at,
          end,
          prepareWeight(props, at, end),
          members,
        );
  const warnings: readonly IAutoMovieMotionError[] = [...(meeting.warnings ?? []), ...(made.warnings ?? [])];
  const notes: Pick<typeof made, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!made.success && (made.value === null || made.value.plan.end <= at.reach))
    return { ...made, value: null, ...notes };
  const { plan, channels }: ICoupled = made.value!;
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPlan(
    elbow === undefined
      ? plan
      : { ...plan, defaults: [...(plan.defaults ?? []), elbow.use] },
    { name: "couple", channels, start: at.reach, end: Math.min(at.back, plan.end) },
  );
  return { ...made, value, ...notes };

  function relabel(finding: IAutoMovieMotionError): IAutoMovieMotionError {
    if (finding.axis !== "carry" && finding.axis !== "mass") return finding;
    const axis: string = finding.axis === "carry" ? "key.holds" : "extra";
    return { ...finding, axis, path: axis };
  }
}
