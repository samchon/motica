import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import {
  prepareHumanClosedCollarRemovalCourse as course,
} from "../apparel/hands/prepareHumanClosedCollarRemovalCourse";
import type { IHumanThreadMeasure } from "../apparel/overhead/IHumanThreadMeasure";
import { certifyLift } from "./prepare-human-reach-remove-closed-collar/certifyLift";
import { prepareLiftWrist } from "./prepare-human-reach-remove-closed-collar/prepareLiftWrist";

/** Take custody at the neck and lift the collar without changing its attitude. */
export function prepareHumanReachRemoveClosedCollar<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IThread<Instant>,
  times: IHumanThreadMeasure,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { garment, phases, held }: typeof props = props;
  const prepared = course(context, props, times.opening);
  if (!prepared.success) return prepared;
  const route = prepared.value;
  const lift = certifyLift(garment, route);
  if (!lift.success) return lift;
  const acquired: ReturnType<typeof AutoMovieMotionHumanGrip.on> = AutoMovieMotionHumanGrip.on(
    context,
    {
      phases,
      side: held!.hand,
      target: route.target,
      time: props.times.opening,
      take: true,
      recourse: [],
      stages: [
        {
          type: "goal",
          start: props.times.clear,
          ...(times.clear === times.end ? {} : { end: "end" as Instant }),
          goal: {
            effector: { type: "held", prop: garment },
            target: { type: "world", transform: route.raised },
            track: "frozen",
            align: "frame",
            freedom: { type: "fixed" },
          },
        },
      ],
    },
  );
  const warnings: IAutoMovieMotionError[] = [
    ...(prepared.warnings ?? []),
    ...(lift.warnings ?? []),
    ...(acquired.warnings ?? []),
  ];
  if (!acquired.success)
    return warnings.length === 0 ? acquired : { ...acquired, warnings };
  const grip: NonNullable<typeof acquired.value> = acquired.value;
  const tracks: IAutoMovieMotionHumanPreparedTrack[] = [];
  for (const track of grip.tracks) {
    if (track.type !== "limb" || track.limb !== `${held!.hand}Arm`) {
      tracks.push(track);
      continue;
    }
    const wrist = prepareLiftWrist(context, track, route, times, lift.value);
    warnings.push(...(wrist.warnings ?? []));
    if (!wrist.success) return {
      ...wrist,
      ...(warnings.length === 0 ? {} : { warnings }),
      value: prepareHumanPart({ tracks: [
        { ...track, end: times.opening },
        ...(wrist.value === null ? [] : [wrist.value]),
      ] }),
    };
    tracks.push({ ...track, end: times.opening }, wrist.value);
  }
  // The retained hold owns custody from closure. Keep the contact for film
  // checks without publishing a second carrying span for the same hand.
  const value: IAutoMovieMotionHumanPreparedPart = {
    ...grip,
    tracks,
    contacts: grip.contacts.map(
      (contact: IAutoMovieMotionHumanPreparedContact): IAutoMovieMotionHumanPreparedContact =>
        contact.kind === "grip" && contact.support.kind === "prop" && contact.support.subject === garment
          ? {
              ...contact,
              support: { ...contact.support, point: held!.site, carries: false },
            }
          : contact,
    ),
    events: [...grip.events, { name: "collarClear", time: times.clear }],
  };
  return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
