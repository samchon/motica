import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { HUMAN_MEETING_COMFORT } from "../meeting-contacts/HUMAN_MEETING_COMFORT";
import type { IMeetingClaspPalm } from "./IMeetingClaspPalm";
import { meetingClaspCandidates } from "./meetingClaspCandidates";
import { meetingClaspCost } from "./meetingClaspCost";
import { prepareMeetingClaspClearance } from "./prepareMeetingClaspClearance";

/**
 * Pick both palm turns at one fixed contact, keeping the pump reachable.
 * Like `HumanClasp`, test open hands before choosing a pair. Use the posed
 * palm, digit and forearm profile shapes as in `HandOverlap`, allowing the
 * intended hand-on-hand contact and requiring clearance from both forearms.
 * Rank the reached, clear pairs within the upper-arm comfort band first.
 */
export function fitHumanMeetingClasp(
  a: IMeetingClaspPalm,
  b: IMeetingClaspPalm,
  amplitude: number,
): IAutoMovieResult<Readonly<Record<string, number>>, IAutoMovieMotionError, null> {
  const [first, second]: readonly [IMeetingClaspPalm, IMeetingClaspPalm] =
    a.role.subject < b.role.subject ? [a, b] : [b, a];
  const one: ReturnType<typeof meetingClaspCandidates> = meetingClaspCandidates(
    first,
    amplitude,
  );
  const two: ReturnType<typeof meetingClaspCandidates> = meetingClaspCandidates(
    second,
    amplitude,
  );
  const clears: ReturnType<typeof prepareMeetingClaspClearance> = prepareMeetingClaspClearance(
    one.segments,
    two.segments,
    `${first.side}LowerArm`,
    `${second.side}LowerArm`,
  );
  let best: Readonly<Record<string, number>> | undefined;
  let band: boolean = false;
  let least: number = Infinity;
  for (const x of one.fits)
    for (const y of two.fits) {
      const cost: number =
        Math.max(meetingClaspCost(x.reach, first), meetingClaspCost(y.reach, second)) +
        0.01 * (Math.abs(x.reach.turn) + Math.abs(y.reach.turn));
      const comfortable: boolean = Math.max(x.elevation, y.elevation) <= HUMAN_MEETING_COMFORT;
      if (
        (band && !comfortable) || (comfortable === band && cost >= least) ||
        AutoMovieEngineVector3.distance(x.palm, y.palm) >
          AutoMovieEngineFilmTolerance.SITE ||
        !clears(x.segments, y.segments)
      )
        continue;
      band = comfortable;
      least = cost;
      best = { [first.role.name]: x.reach.turn, [second.role.name]: y.reach.turn };
    }
  if (best !== undefined) return { success: true, value: best };
  return refuseHumanMotion({
    kind: "reach",
    axis: "roles",
    value: [first.role.subject, second.role.subject],
    reason: `${first.role.subject} and ${second.role.subject} have no shared handshake turn that reaches the pump and clears both forearms at the clasp`,
    fix: "bring the performers within reach of a clear palm-to-palm clasp",
  }, undefined, first.surface.point);
}
