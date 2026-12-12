import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import { prepareHumanLimbSeeds } from "../action-preparation/prepareHumanLimbSeeds";
import { moved } from "./moved";
import { prepareOpened } from "./prepareOpened";

/**
 * Solve what a placed action's limb goals are closed from, once, on the action
 * as its own tracks compose it: the root and the trunk as every track of it
 * leaves them, and the goals its posture leaves open, less a limb that a track
 * of it closes on a goal of its own then.
 */
export function fitHumanSegment(
  person: IAutoMovieMotionHumanSegment.IPerson,
  segment: IAutoMovieMotionHumanSegment,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError> {
  const motion: IAutoMovieMotionHumanPrepared = segment.motion;
  // The temporary opening leaves other actors, carried holds and overlays out.
  // Retain cold reads where its own writers can still observe a live placement.
  let share: boolean =
    motion.inputs.length === 0 &&
    motion.drives.length === 0 &&
    motion.launches.length === 0 &&
    motion.contacts.every(({ support }) => support.kind === "ground") &&
    segment.context.carrier === undefined &&
    segment.anchors === undefined &&
    segment.stops.length === 0;
  const postures: IAutoMovieMotionHumanPreparedPosture[] = [];
  for (const track of motion.tracks) {
    if (track.type !== "posture") continue;
    if (
      (track.follows?.length ?? 0) !== 0 ||
      track.stop !== undefined ||
      track.placed !== undefined ||
      track.preparePlaced !== undefined
    )
      share = false;
    if (postures[track.slot] === undefined) postures[track.slot] = track;
  }
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  const value: IAutoMovieMotionHumanPrepared = {
    ...motion,
    tracks: motion.tracks.map(
      (
        track: IAutoMovieMotionHumanPreparedTrack,
      ): IAutoMovieMotionHumanPreparedTrack => {
        if (track.type !== "goals") return track;
        const posture: IAutoMovieMotionHumanPreparedPosture =
          postures[track.slot]!;
        const open: (t: number) => IAutoMovieMotionHumanPosture = prepareOpened(
          person,
          segment,
          posture,
        );
        const samples: Map<number, IAutoMovieMotionHumanPosture> | undefined =
          share ? new Map() : undefined;
        try {
          const fits: ReturnType<typeof prepareHumanLimbSeeds> = prepareHumanLimbSeeds({
            body: person.performer.body,
            entry: segment.context.entry.pose,
            end: motion.end,
            events: motion.events,
            contacts: motion.contacts,
            posture: samples === undefined ? open : read,
            share,
            ...(posture.legsStill === undefined || moved(motion, posture)
              ? {}
              : { legsStill: posture.legsStill }),
          });
          warnings.push(...(fits.warnings ?? []));
          if (fits.success) return { ...track, fits: fits.value };
          errors.push(...fits.errors);
          const { fits: _prior, ...openTrack } = track;
          return openTrack;
        } finally {
          // Only this goal slot's seed preparation owns these samples.
          samples?.clear();
        }

        function read(t: number): IAutoMovieMotionHumanPosture {
          const prior: IAutoMovieMotionHumanPosture | undefined = samples!.get(t);
          if (prior !== undefined) return prior;
          const opened: IAutoMovieMotionHumanPosture = open(t);
          samples!.set(t, opened);
          return opened;
        }
      },
    ),
  };
  const notices: Pick<ReturnType<typeof fitHumanSegment>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  return errors.length === 0
    ? { success: true, value, ...notices }
    : { success: false, value, errors, ...notices };
}
