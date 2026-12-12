import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  AutoMovieMotionHumanChannel,
  IAutoMovieJointPose,
  IAutoMovieMotionInterval,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import { humanTrackChannels } from "../action-channels/humanTrackChannels";
import { motionHumanChannel } from "../action-channels/motionHumanChannel";
import { findHumanContactLimb } from "../action-preparation/findHumanContactLimb";
import { DEGREES } from "../angle-units/DEGREES";
import { STAND_SWAY } from "../locomotion/STAND_SWAY";
import { STAND_SWAY_FREQUENCY } from "../locomotion/STAND_SWAY_FREQUENCY";
import { subtractHumanAuditInterval } from "../motion-audit-timing/subtractHumanAuditInterval";
import { INSPIRATION } from "./prepare-breath/INSPIRATION";
import { TIDAL } from "./prepare-breath/TIDAL";
import { restingRate } from "./prepare-breath/restingRate";

/** Bind quiet postural sway and breathing after grounded, free poses. */
export function prepareHumanLivingIdle(
  person: IAutoMovieMotionHumanSegment.IPerson,
): IAutoMovieMotionHumanSegment.IIdle | undefined {
  const { body } = person.performer;
  const spans: Map<number, readonly IAutoMovieMotionInterval[]> = new Map();
  const tidal: ReadonlySet<AutoMovieMotionHumanChannel> = new Set(
    TIDAL.map(([bone]): AutoMovieMotionHumanChannel => motionHumanChannel(bone)),
  );
  const occupied: IAutoMovieMotionInterval[] = [
    ...person.holds,
    ...person.overlays.map(({ entryTime, end }): IAutoMovieMotionInterval => ({
      start: entryTime,
      end,
    })),
    ...person.layers.flatMap(({ part, start, end }): IAutoMovieMotionInterval[] =>
      part.tracks
        .filter((track): boolean =>
          humanTrackChannels(track).some((channel): boolean => tidal.has(channel)),
        )
        .map((track): IAutoMovieMotionInterval => ({
          start: Math.max(start, track.start),
          end: Math.min(end, track.end),
        })),
    ),
  ];
  for (const [i, segment] of person.segments.entries()) {
    const { context, end, motion, offset, params } = segment;
    const next: number = person.segments[i + 1]?.entryTime ?? Infinity;
    const base = motion.ends ?? context.entry.base;
    if (next <= end ||
        (base.kind !== "standing" && base.kind !== "seated") ||
        ("sway" in params && params.sway === 0)) continue;
    const contacts = motion.contacts.filter(({ start, end: stop }) =>
      offset + start * motion.end <= end && end <= offset + stop * motion.end);
    if (contacts.some((contact: IAutoMovieMotionHumanPreparedContact): boolean => {
      if (contact.kind === "strike") return false;
      const limb: AutoMovieHumanLimb | undefined = findHumanContactLimb(contact.part);
      return limb === "leftArm" || limb === "rightArm" ||
        contact.part === "chest" || contact.part === "back";
    })) continue;
    let free: readonly IAutoMovieMotionInterval[] = [{ start: end, end: next }];
    for (const blocked of occupied) {
      if (blocked.start < blocked.end && blocked.start < next && blocked.end > end)
        free = subtractHumanAuditInterval(free, blocked);
    }
    if (free.length > 0) spans.set(end, free);
  }
  const seed = person.segments[0]?.context.random("living-idle");
  if (spans.size === 0 || seed === undefined) return undefined;
  const rate: number = restingRate(seed.stream("rate")) / 60;
  const phase: number = seed.stream("phase").float(0);
  const across: (time: number) => number = AutoMovieEngineMotionSampling.prepareQuietMotionNoise(
    seed.stream("swayX"), STAND_SWAY_FREQUENCY,
  );
  const along: (time: number) => number = AutoMovieEngineMotionSampling.prepareQuietMotionNoise(
    seed.stream("swayZ"), STAND_SWAY_FREQUENCY,
  );
  // Reuse the stand's quiet displacement over this body's spine-to-head lever.
  // The spine carries the upper body; the feet and the seat keep their frame.
  const lever: number = AutoMovieEngineVector3.distance(
    body.rest[AutoMovieEngineBoneIndex.spine]!,
    body.rest[AutoMovieEngineBoneIndex.head]!,
  );
  const amplitude: number = Math.atan2(STAND_SWAY, lever) * DEGREES / 2;
  const { share } = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  // A fifth of a tidal cycle keeps the default breath subtle.
  const tidalScale: number = 0.2;
  const fade: number = 0.4;
  return {
    at(end, time): IAutoMovieMotionHumanSegment.IIdleSample | undefined {
      const gap: IAutoMovieMotionInterval | undefined = spans.get(end)?.find(
        ({ start, end }): boolean => start < time && time < end,
      );
      if (gap === undefined) return undefined;
      const turns: number = phase + rate * time;
      const u: number = turns - Math.floor(turns);
      const breath: number = u < INSPIRATION
        ? share(u / INSPIRATION)
        : share((1 - u) / (1 - INSPIRATION));
      const envelope: number = share(Math.min(time - gap.start, gap.end - time) / fade);
      return {
        breath: tidalScale * breath * envelope,
        across: amplitude * across(time) * envelope,
        along: amplitude * along(time) * envelope,
      };
    },
    moves(start, end): boolean {
      if (start === end) return false;
      for (const gaps of spans.values())
        if (gaps.some((gap): boolean => gap.start < end && gap.end > start))
          return true;
      return false;
    },
    add(posture, sample): IAutoMovieMotionHumanPosture {
      const joints: IAutoMovieMotionHumanPosture["joints"] = { ...posture.joints };
      for (const [bone, { x, y, z }] of TIDAL) {
        const before = joints[bone];
        if (before === undefined) continue;
        const sways: boolean = bone === "spine";
        const joint: IAutoMovieJointPose = body.projection.values(
          bone,
          before[0] + x * sample.breath + (sways ? sample.along : 0),
          before[1] + y * sample.breath + (sways ? sample.across : 0),
          before[2] + z * sample.breath,
        );
        joints[bone] = [joint.flexion ?? 0, joint.abduction ?? 0, joint.twist ?? 0];
      }
      return { ...posture, joints };
    },
  };
}
