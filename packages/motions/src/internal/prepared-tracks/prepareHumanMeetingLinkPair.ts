import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionOscillator,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedRoot,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionOscillator,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanEntry } from "../../authoring/AutoMovieMotionHumanEntry";
import { HUMAN_KEY_FINEST } from "../action-preparation/HUMAN_KEY_FINEST";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanMeetingLink } from "../meeting-contacts/prepareHumanMeetingLink";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import { SIDES } from "../reference-frames/SIDES";
import { ZERO } from "../reference-frames/ZERO";
import { prepareStepFollowWindow } from "../secondary-follow/prepareStepFollowWindow";
import { placeHumanKeys } from "./placeHumanKeys";
import type { IPlacedWalk } from "./prepare-human-meeting-link-pair/IPlacedWalk";
import type { IRootCorrection } from "./prepare-human-meeting-link-pair/IRootCorrection";
import { certifyLegs } from "./prepare-human-meeting-link-pair/certifyLegs";
import { prepareIndependentWalk } from "./prepare-human-meeting-link-pair/prepareIndependentWalk";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareReader } from "./prepare-human-meeting-link-pair/prepareReader";
import { unsupported } from "./prepare-human-meeting-link-pair/unsupported";
import { withReader } from "./prepare-human-meeting-link-pair/withReader";
import { writesBearing } from "./prepare-human-meeting-link-pair/writesBearing";
import { admitStepGround } from "./prepare-step-footwork/admitStepGround";
import { prepareHumanRootTrack } from "./prepareHumanRootTrack";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Prepare both gait roots, retaining their world-space foot tracks. */
export function prepareHumanMeetingLinkPair<Instant extends string>(
  props: IAutoMovieMotionHumanMeeting.ILinkPair<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanMeeting.IPreparedLinkPair, IAutoMovieMotionError, IAutoMovieMotionHumanMeeting.IPreparedLinkPair | null> {
  const { leader, follower, compliance, restOffset } = props;
  const first: IAutoMovieMotionHumanActionContext = leader.context;
  const second: IAutoMovieMotionHumanActionContext = follower.context;
  const start: number = follower.phases.time(follower.start);
  const end: number = follower.phases.time(follower.end);
  const opening: number = second.offset + start - first.offset;
  const release: number = second.offset + end - first.offset;
  if (first.subject === second.subject)
    return refuseHumanMotion({
      kind: "participant", axis: "pair", value: first.subject,
      reason: "both roles use the same performer", fix: "give each role its own performer",
    });
  if (start < 0 || end <= start || end > follower.phases.end || opening < 0 || release > leader.phases.end)
    return refuseHumanMotion({
      kind: "parameter", axis: "end", value: { start, end },
      feasible: { kind: "range", minimum: Math.max(0, first.offset - second.offset),
        maximum: Math.min(follower.phases.end, first.offset + leader.phases.end - second.offset), unit: "s" },
      reason: "the hold must span positive time on both actors' clocks",
      fix: "give both actors an action that covers the whole hold",
    });
  const delay = admitHumanNumericRange("compliance.delay", compliance.delay, {
    kind: "range", minimum: 0, maximum: null, unit: "s",
  });
  if (!delay.success) return delay;
  const damping = admitHumanNumericRange("compliance.damping", compliance.damping, {
    kind: "range", minimum: 0, maximum: null, unit: "", open: "minimum",
  });
  if (!damping.success) return damping;
  const frequency = admitHumanNumericRange("compliance.frequency", compliance.frequency, {
    kind: "range", minimum: 0, maximum: 1 / (4 * HUMAN_KEY_FINEST), unit: "Hz", open: "minimum",
  });
  if (!frequency.success) return frequency;
  const height = admitHumanNumericRange("restOffset.y", restOffset.y, {
    kind: "range", minimum: 0, maximum: 0, unit: "m",
  });
  if (!height.success) return height;
  for (const context of [first, second]) {
    const grounded = admitStepGround(context);
    if (!grounded.success) return grounded;
    for (const side of SIDES) {
      const support = AutoMovieMotionHumanEntry.support(context, `${side}Foot`);
      if (support?.support.kind !== "ground" || (support.support.height ?? 0) !== 0)
        return unsupported(context, "the entry needs two plants on the level world floor");
    }
    if (context.carrier !== undefined || context.obstacles().length !== 0)
      return unsupported(context, "the root excursion needs a clear level floor without a moving carrier");

    if (context.beneath?.some((part): boolean =>
      part.ends !== undefined || part.limits.length !== 0 || part.tracks.some(writesBearing),
    ))
      return unsupported(context, "an underlying part changes the root, trunk or bearing legs of the linked walk");
  }

  const nominal: IAutoMovieMotionHumanPreparedPart = joinHumanParts([
    leader.walk,
    ...(first.beneath ?? []),
  ]);
  const placed: IPlacedWalk = {
    subject: first.subject,
    motion: { ...nominal, end: leader.phases.end, interrupts: {} },
    offset: first.offset,
    entryTime: first.offset,
    end: first.offset + leader.phases.end,
  };
  const leaderAt: ReturnType<typeof prepareReader> = prepareReader(
    first,
    nominal,
    leader.phases.end,
  );
  const follow: ReturnType<typeof prepareStepFollowWindow> = follower.walk === undefined
    ? prepareStepFollowWindow(withReader(second, first.subject, leaderAt), {
        anchor: "meeting.link",
        source: placed,
        partner: first.subject,
        start,
        delay: compliance.delay,
        holdEnd: end,
        actionEnd: follower.phases.end,
      })
    : prepareIndependentWalk({
        leader: first,
        follower: second,
        placed,
        walk: follower.walk,
        opening,
        release,
        start,
        end,
        delay: compliance.delay,
        followerEnd: follower.phases.end,
      });
  if (!follow.success) return follow;
  const lagged: IAutoMovieMotionHumanPreparedPart = follow.value;
  if (lagged.events.length === 0)
    return unsupported(first, "both roles need a travelling gait with complete footfalls");
  const delayed: number = start + compliance.delay;
  const waitingFeet: readonly IAutoMovieMotionHumanPreparedContact[] =
    delayed === 0
      ? []
      : SIDES.map(
          (side): IAutoMovieMotionHumanPreparedContact => ({
            part: `${side}Foot`,
            kind: "plant",
            socket: "heel",
            support: { kind: "ground" },
            start: 0,
            end: delayed / follower.phases.end,
          }),
        );
  const followWalk: IAutoMovieMotionHumanPreparedPart = {
    ...lagged,
    tracks: lagged.tracks.map(
      (track): IAutoMovieMotionHumanPreparedTrack => ({
        ...track,
        start,
        end: Infinity,
      }),
    ),
    contacts: [...waitingFeet, ...lagged.contacts],
  };

  const origin: ReturnType<typeof leaderAt.observe> = leaderAt.observe(second.offset + start);
  if (!origin.success) return withContactWarnings({ ...origin, value: pair(nominal, followWalk) }, follow);
  const spring: IAutoMovieMotionOscillator.IPairResponse =
    AutoMovieEngineMotionOscillator.preparePair({
      frequency: compliance.frequency,
      damping: compliance.damping,
      restOffset,
      first: {
        value: AutoMovieEngineVector3.horizontal(
          origin.value.root,
        ),
        rate: ZERO,
        mass: first.body.measure.mass,
      },
      second: {
        value: AutoMovieEngineVector3.horizontal(second.entry.posture.root),
        rate: ZERO,
        mass: second.body.measure.mass,
      },
    });
  const atStart: IAutoMovieMotionOscillator.IPairSample = spring.at(0);
  const elapsed: number = end - start;
  const spread: number = 1 / (4 * compliance.frequency);
  const count: number = Math.ceil(elapsed / spread);
  const events: readonly IAutoMovieMotionEvent[] = leader.walk.events.map(
    (event): IAutoMovieMotionEvent => ({
      ...event,
      time: event.time + first.offset - second.offset,
    }),
  );
  const landmarks: readonly number[] = [...new Set([
    0, elapsed,
    ...Array.from({ length: count - 1 }, (_entry, i): number => elapsed * (i + 1) / count),
    ...[...events, ...lagged.events].map(({ time }): number => time - start).filter((t): boolean => t > 0 && t < elapsed),
  ])].sort((a, b): number => a - b);
  function correction(t: number): IRootCorrection {
    const sample: IAutoMovieMotionOscillator.IPairSample = spring.at(t);
    return {
      first: AutoMovieEngineVector3.subtract(
        sample.first.value,
        atStart.first.value,
      ),
      second: AutoMovieEngineVector3.subtract(
        sample.second.value,
        atStart.second.value,
      ),
    };
  }
  function rootTracks(times: readonly number[]): readonly [
    IAutoMovieMotionHumanPreparedRoot,
    IAutoMovieMotionHumanPreparedRoot,
  ] {
    const values: readonly IRootCorrection[] = times.map(correction);
    function track(role: keyof IRootCorrection, from: number): IAutoMovieMotionHumanPreparedRoot {
      return prepareHumanRootTrack({
        start: from,
        end: Infinity,
        blend: "add",
        position: times.map(
          (time, i): AutoMovieEngineMotionKeyCurve.IVectorKey => ({
            type: i === 0 || i === times.length - 1 ? "stop" : "pass",
            time: from + time,
            value: values[i]![role],
          }),
        ),
        rotation: [
          {
            type: "stop",
            time: from,
            value: AutoMovieEngineQuaternion.identity(),
          },
        ],
      });
    }
    return [track("first", opening), track("second", start)];
  }
  const fittedKeys: ReturnType<typeof placeHumanKeys> = placeHumanKeys({
    times: landmarks,
    error(keys: readonly number[]): (t: number) => number {
      const [leaderRoot, followerRoot] = rootTracks(keys);
      const firstAt = prepareReadPreparedVector(leaderRoot.position);
      const secondAt = prepareReadPreparedVector(followerRoot.position);
      return (t: number): number => {
        const { first, second }: IRootCorrection = correction(t);
        return Math.max(
          AutoMovieEngineVector3.distance(firstAt(opening + t), first),
          AutoMovieEngineVector3.distance(secondAt(start + t), second),
        ) / AutoMovieEngineFilmTolerance.REFINEMENT;
      };
    },
  });
  if (!fittedKeys.success) return withContactWarnings({ ...fittedKeys, value: pair(nominal, followWalk) }, follow, origin);
  const times: readonly number[] = fittedKeys.value;
  const [leaderRoot, followerRoot] = rootTracks(times);
  const firstFit: ReturnType<typeof certifyLegs> = certifyLegs(first, nominal, leaderRoot, leader.phases.end);
  if (!firstFit.success) return withContactWarnings({ ...firstFit, value: pair(nominal, followWalk) }, follow, origin, fittedKeys);
  const secondFit: ReturnType<typeof certifyLegs> = certifyLegs(second, followWalk, followerRoot, follower.phases.end);
  if (!secondFit.success) return withContactWarnings({ ...secondFit, value: pair(nominal, followWalk) }, follow, origin, fittedKeys, firstFit);
  const firstPart: IAutoMovieMotionHumanPreparedPart = joinHumanParts([
    nominal,
    prepareHumanPart({ tracks: [leaderRoot] }),
  ]);
  const followerBase: IAutoMovieMotionHumanPreparedPart = joinHumanParts([
    followWalk,
    ...(second.beneath ?? []),
    prepareHumanPart({ tracks: [followerRoot] }),
  ]);
  const receiver: ReturnType<typeof prepareReader> = prepareReader(first, firstPart, leader.phases.end);
  const linked: IAutoMovieMotionHumanActionContext = withReader(
    { ...second, beneath: [followerBase] },
    first.subject,
    receiver,
  );
  const hold: ReturnType<typeof prepareHumanMeetingLink<Instant>> = prepareHumanMeetingLink(
    linked,
    {
      role: "lead",
      phases: follower.phases,
      partner: first.subject,
      holds: follower.holds,
      start: follower.start,
      end: follower.end,
    },
    events,
    receiver.prepareObservedBones,
  );
  return withContactWarnings(hold.success
    ? { ...hold, value: pair(firstPart, joinHumanParts([followerBase, hold.value])) }
    : { ...hold, value: pair(nominal, followWalk) }, follow, origin, fittedKeys, firstFit, secondFit);

  function pair(
    leaderPart: IAutoMovieMotionHumanPreparedPart,
    followerPart: IAutoMovieMotionHumanPreparedPart,
  ): IAutoMovieMotionHumanMeeting.IPreparedLinkPair {
    return {
      leader: { subject: first.subject, body: first.body, offset: first.offset, part: leaderPart },
      follower: { subject: second.subject, body: second.body, offset: second.offset, part: followerPart },
    };
  }
}
