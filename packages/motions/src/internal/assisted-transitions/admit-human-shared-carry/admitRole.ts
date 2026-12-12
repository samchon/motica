import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanSharedCarry,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanPerformancePerson } from "../../human-performance-reading/readHumanPerformancePerson";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { sharedCarryFailure } from "../sharedCarryFailure";
import type { ICue } from "./ICue";
import { SHARED_CLOCK } from "./SHARED_CLOCK";
import { sameSharedSecond } from "./sameSharedSecond";

/**
 * Use the realized segment and its named material grip, not a nominal event.
 */
export function admitRole(
  self: IHumanPerformanceState,
  episode: IAutoMovieMotionHumanSharedCarry.IPreparedEpisode,
  role: IAutoMovieMotionHumanSharedCarry.IPreparedRole,
  point: IAutoMovieVector3,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const person: IAutoMovieMotionHumanSegment.IPerson =
    readHumanPerformancePerson(self, role.subject);
  const matches: IAutoMovieMotionHumanSegment[] = [
    ...person.segments,
    ...person.overlays,
  ].filter(
    (segment: IAutoMovieMotionHumanSegment): boolean =>
      segment.id === role.anchor,
  );
  const segment: IAutoMovieMotionHumanSegment | undefined = matches[0];
  if (
    matches.length !== 1 ||
    segment === undefined ||
    role.start < segment.entryTime - SHARED_CLOCK ||
    role.end > segment.end + SHARED_CLOCK
  )
    return sharedCarryFailure(
      episode,
      "play each named role through its complete grip and displayed verification",
      role.start, point, role,
    );
  const { offset: start, motion }: IAutoMovieMotionHumanSegment = segment;
  const hand: "leftHand" | "rightHand" =
    role.hand === "left" ? "leftHand" : "rightHand";
  const contacts: IAutoMovieMotionHumanPreparedContact[] =
    motion.contacts.filter(
      (contact: IAutoMovieMotionHumanPreparedContact): boolean =>
        contact.kind === "grip" &&
        contact.part === hand &&
        contact.support.kind === "prop" &&
        contact.support.carries !== false &&
        contact.support.subject === episode.prop &&
        contact.support.point === role.handle &&
        sameSharedSecond(
          Math.max(segment.entryTime, start + contact.start * motion.end),
          role.start,
        ) &&
        sameSharedSecond(
          Math.min(segment.end, start + contact.end * motion.end),
          role.end,
        ),
    );
  const cues: readonly ICue[] = [
    { name: "gripClosed", time: role.start },
    { name: "settled", time: episode.settled },
    { name: "release", time: role.end },
  ];
  if (
    contacts.length !== 1 ||
    cues.some(
      (cue: ICue): boolean =>
        motion.events.filter(
          (event: IAutoMovieMotionEvent): boolean =>
            event.name === cue.name &&
            sameSharedSecond(start + event.time, cue.time),
        ).length !== 1,
    )
  )
    return sharedCarryFailure(
      episode,
      "match the played hand, handle and closure, settle and release seconds",
      role.start, point, role,
    );
  return { success: true, value: undefined };
}
