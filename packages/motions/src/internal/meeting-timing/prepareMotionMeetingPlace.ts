import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieMotionHumanTarget,
  IAutoMovieMotionMeeting,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanFramePoint } from "../reference-frames/prepareHumanFramePoint";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/*
 * The meeting of an action two or more performers do together: one frame with
 * the place of each shared contact, and the film seconds all arrive at, hold
 * and leave.
 *
 * A meeting is computed once, by a pure function of where and when each role
 * sets out, and every role's law reads the same record, so no law derives its
 * partner's side of a contact. The roles are put in one order (by role name,
 * then by subject) before anything is computed, so the record is the same
 * whichever role asks first. A role with no performer is left out: the contacts
 * are then the present role's default places and the meeting is not solid, so
 * each role's law performs alone in the air.
 */
/**
 * A contact of a meeting as the place one performer directs a movement at:
 * the contact's world point, facing back at that performer along the floor.
 *
 * @param meeting The meeting.
 * @param contact The contact's name.
 * @returns The directed contact reader or the list of available contacts
 *   when the meeting lacks the requested one.
 */
export function prepareMotionMeetingPlace(
  meeting: IAutoMovieMotionMeeting,
  contact: string,
): IAutoMovieResult<
  (posture: Pick<IAutoMovieMotionHumanPosture, "root" | "yaw">) => IAutoMovieMotionHumanTarget.IPlace,
  IAutoMovieMotionError,
  null
> {
  const local: IAutoMovieVector3 | undefined = meeting.contacts[contact];
  if (local === undefined) {
    const names: string[] = Object.keys(meeting.contacts);
    return refuseHumanMotion({
      kind: "parameter",
      axis: "contact",
      value: contact,
      feasible: { kind: "alternatives", values: names },
      reason: `the ${meeting.kind} has no contact "${contact}"; its contacts are ${names.join(", ")}`,
      fix: "name one of the meeting's contacts",
    }, meeting.instants.stroke);
  }
  const { solid }: IAutoMovieMotionMeeting = meeting;
  const point: IAutoMovieVector3 = prepareHumanFramePoint(meeting.frame)(local);
  const surface: IAutoMovieVector3 | undefined = meeting.normals?.[contact];
  if (surface !== undefined) {
    const normal: IAutoMovieVector3 = prepareHumanFramePoint({
      origin: { x: 0, y: 0, z: 0 },
      yaw: meeting.frame.yaw,
    })(surface);
    return { success: true, value: (): IAutoMovieMotionHumanTarget.IPlace => ({ point, solid, normal }) };
  }
  return { success: true, value: facing };

  function facing(
    posture: Pick<IAutoMovieMotionHumanPosture, "root" | "yaw">,
  ): IAutoMovieMotionHumanTarget.IPlace {
    const back: IAutoMovieVector3 = {
      x: posture.root.x - point.x,
      y: 0,
      z: posture.root.z - point.z,
    };
    return {
      point,
      normal:
        AutoMovieEngineVector3.length(back) < 1e-9
          ? prepareHumanFramePoint({
              origin: { x: 0, y: 0, z: 0 },
              yaw: posture.yaw,
            })({ x: 0, y: 0, z: -1 })
          : AutoMovieEngineVector3.normalize(back),
      solid,
    };
  }
}
