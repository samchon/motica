import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPlacedAction,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanBearingTranslation } from "../group-contact/prepareHumanBearingTranslation";
import { shareHumanBearingTranslation } from "../group-contact/shareHumanBearingTranslation";
import type { IHumanMeetingBearingSites } from "./IHumanMeetingBearingSites";
import type { IHumanMeetingBearingWindows } from "./IHumanMeetingBearingWindows";
import { constrainedMeetingBearing } from "./constrainedMeetingBearing";
import { movingMeetingBearingRefusal } from "./movingMeetingBearingRefusal";
import { verifyMeetingBearingContact } from "./verifyMeetingBearingContact";

/** Equal world displacements keep every posed material point fixed in relative space. */
export function prepareMovingMeetingBearing(
  context: IAutoMovieMotionHumanActionContext,
  other: IAutoMovieMotionHumanPerformerReader,
  placed: IAutoMovieMotionHumanPlacedAction,
  anchor: string,
  type: "elbow" | "forearm" | "chest",
  sites: IHumanMeetingBearingSites,
  { actor, partner, film }: IHumanMeetingBearingWindows,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const beneath: readonly IAutoMovieMotionHumanPreparedPart[] = context.beneath ?? [];
  const own: IAutoMovieMotionHumanPreparedPosture.IRigidTranslation | undefined =
    context.carrier !== undefined || context.entry.from !== undefined || beneath.some(constrainedMeetingBearing)
      ? undefined
      : prepareHumanBearingTranslation(
          beneath.flatMap(({ tracks }) => tracks),
          actor,
          context.offset,
          context.entry.pose,
        );
  if (own === undefined)
    return movingMeetingBearingRefusal("holds[0].effector", context.subject, "the performer needs a complete unplanted base with fixed joints and a direct world translation", film.start);
  const theirs: IAutoMovieMotionHumanPreparedPosture.IRigidTranslation | undefined = constrainedMeetingBearing(
    placed.motion,
  )
    ? undefined
    : prepareHumanBearingTranslation(
        placed.motion.tracks,
        partner,
        placed.offset,
      );
  if (!shareHumanBearingTranslation(own, theirs))
    return movingMeetingBearingRefusal("anchor", anchor, "both prepared bodies need the same world displacement throughout the contact, using one affine or quadratic cell or matching minimum-jerk stops", film.start);

  const track: IAutoMovieMotionHumanPreparedPosture = {
    type: "posture",
    name: `meeting.link.${type}`,
    slot: 0,
    over: true,
    channels: [],
    driven: [],
    start: actor.start,
    end: actor.start,
    read: () => context.entry.posture,
    verifyDisplayed(prepareBones, span, translation): readonly IAutoMovieMotionError[] | undefined {
      if (span.end < film.start || span.start > film.end) return;
      const displayed: IAutoMovieMotionHumanPreparedPosture.IRigidTranslation | undefined = translation?.(film);
      if (displayed === undefined)
        return movingMeetingBearingRefusal("holds[0].effector", context.subject, "the complete bearing base must display over the entire contact window", film.start).errors;
      if (!shareHumanBearingTranslation(displayed, translation?.(film, anchor))) {
        if (!shareHumanBearingTranslation(own, displayed))
          return movingMeetingBearingRefusal("holds[0].effector", context.subject, "the placed bearing base changed its prepared world displacement", film.start).errors;
        return movingMeetingBearingRefusal("anchor", anchor, "the placed performances must keep the same certified world displacement throughout the contact", film.start).errors;
      }
      return verifyMeetingBearingContact(
        context.body,
        other.body,
        prepareBones()(film.start),
        other.prepareBones()(film.start),
        sites,
        film.start,
      )?.errors;
    },
  };
  return { success: true, value: prepareHumanPart({ tracks: [track], contacts: [sites.contact] }) };
}
