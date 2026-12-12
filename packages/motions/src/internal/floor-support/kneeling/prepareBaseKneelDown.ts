import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanPlan } from "../../action-preparation/IHumanPlan";
import { placeHumanActionResult } from "../../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../../action-preparation/prepareHumanPlan";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareBasePhasePlan } from "../../action-preparation/prepareBasePhasePlan";
import { admitExpectedHumanBase } from "../../entry-support/expectHumanBase";
import { prepareBaseKneelPalm } from "../../material-contact/geometry/prepareBaseKneelPalm";
import type { IBasePhaseKey } from "../../phase-clock/IBasePhaseKey";
import { prepareBasePhaseSupport } from "../../phase-clock/prepareBasePhaseSupport";
import { HALF_KNEEL_DESCENT_TRACK } from "./HALF_KNEEL_DESCENT_TRACK";
import { kneelThighHands } from "./kneelThighHands";
import { planKneel } from "./planKneel";
import { prepareBaseKneelRise } from "./prepareBaseKneelRise";
import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Place the descent or a supported half-kneel rise on the authored clock. */
export function prepareBaseKneelDown<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IKneelDown<Instant>,
): IAutoMovieResult<
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedPart | null
> {
  const entry = admitExpectedHumanBase(context, props.rise === true ? "kneeling" : "standing");
  if (!entry.success) return entry;
  const { phases, times, knees, lead = "right", hands = "free", on } = props;
  const timing = readHumanValidation(context, () => ({
    contact: phases.time(times.contact), settled: phases.time(times.settled),
  }));
  if (!timing.success) return timing;
  const { contact, settled } = timing.value;
  if (props.rise === true) {
    if (props.palm !== undefined)
      return refuseHumanMotion({
        kind: "affordance",
        axis: "rise",
        value: props.palm,
        reason: "the matching half-kneel rise needs free hands and has no palm release",
        fix: "rise from a matching free-handed half-kneel descent",
      }, context.offset + contact, context.entry.posture.root);
    return prepareBaseKneelRise(context, props, contact, settled);
  }
  if (contact <= 0 || settled < contact || phases.end <= settled ||
      (knees === "both" && contact === settled))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "times",
      value: { contact, settled },
      reason: "the landing needs an approach and a bearing interval, and the two knees need separate landings",
      fix: "put contact and settled inside the phases, with settled after contact for both knees",
    }, context.offset, context.entry.posture.root);
  if (hands === "floor" && props.palm === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "hands",
      value: hands,
      reason: "the knee target does not specify a separate palm bearing site",
      fix: "name the floor face, hand and arrival in palm",
    }, context.offset + contact, context.entry.posture.root);
  if (hands !== "floor" && props.palm !== undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "palm",
      value: props.palm,
      reason: "a floor palm needs hands set to floor",
      fix: "set hands to floor or omit palm",
    }, context.offset + contact, context.entry.posture.root);

  const supports: ReturnType<typeof prepareBasePhaseSupport> =
    prepareBasePhaseSupport(context, phases.end);
  if (!supports.success) return supports;
  const preparePalm: ReturnType<typeof prepareBaseKneelPalm> | undefined =
    hands === "floor" && props.palm !== undefined
      ? prepareBaseKneelPalm(context, props, props.palm, settled, supports.value)
      : undefined;
  if (preparePalm?.success === false) return withContactWarnings(preparePalm, supports);
  const target: ReturnType<ReturnType<typeof context.prepareAim>> | undefined =
    on === undefined ? undefined : context.prepareAim(on)(context.offset + contact);
  if (target?.success === false) return withContactWarnings(target, supports, preparePalm);
  // The single-knee pose settles on contact. A later authored settled mark
  // lies on its hold, while the two-knee settled mark lands the second knee.
  const landing: number = knees === "one" ? contact : settled;
  const planned: ReturnType<typeof planKneel> = withContactWarnings(planKneel({
      ...context,
      params: {
        kind: knees,
        knee: lead,
        hold: phases.end - landing,
        rise: false,
        ...(target === undefined
          ? {}
          : {
              at: {
                kind: "point",
                frame: "world",
                at: target.value.point,
              },
            }),
      },
  }, hands === "thigh" ? "thigh" : "free"), supports, preparePalm, target);
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(planned, context);
  if (!placed.success)
    return { ...placed, value: placed.value === null ? null : prepareHumanPlan(placed.value) };
  const source: IHumanPlan = placed.value;
  const sourceContact: number = source.events.find(
    ({ name }): boolean => name === "kneeContact",
  )!.time;
  const keys: IBasePhaseKey[] = [
    { time: 0, source: 0 },
    { time: contact, source: sourceContact },
  ];
  if (knees === "both")
    keys.push({ time: settled, source: source.events.find(({ name }): boolean => name === "settled")!.time });
  keys.push({ time: phases.end, source: source.end });

  const events: IAutoMovieMotionEvent[] = [
    { name: "kneeContact", time: contact },
  ];
  if (knees === "both") events.push({ name: "secondKnee", time: settled });
  events.push({ name: "settled", time: settled });
  const retimed: ReturnType<typeof prepareBasePhasePlan> = prepareBasePhasePlan(
    hands !== "thigh"
      ? source
      : {
          ...source,
          hands: kneelThighHands(context, knees, lead),
        },
    keys,
    phases.end,
    events,
    context,
  );
  if (!retimed.success) return withContactWarnings(retimed, placed);
  const descent: IAutoMovieMotionHumanPreparedPart = retimed.value;
  if (preparePalm !== undefined) {
    const palm: ReturnType<typeof preparePalm.value> = preparePalm.value(descent);
    return withContactWarnings(palm, placed, retimed);
  }
  if (knees !== "one" || hands !== "free" || context.carrier !== undefined)
    return withContactWarnings(retimed, placed);
  // Keep the descent identifiable when it becomes the next action's entry.
  return withContactWarnings({
    ...retimed,
    value: {
      ...descent,
      tracks: descent.tracks.map((track) =>
        track.type === "posture"
          ? { ...track, name: HALF_KNEEL_DESCENT_TRACK }
          : track.type === "goals"
            ? { ...track, of: HALF_KNEEL_DESCENT_TRACK }
            : track,
      ),
    },
  }, placed);
}
