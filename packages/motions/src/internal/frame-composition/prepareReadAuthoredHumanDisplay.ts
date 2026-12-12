import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanComposed,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanSegment,
  IAutoMoviePose,
} from "@automovie/interface";

import { hasDirectHumanDisplay } from "../human-performance-reading/display/hasDirectHumanDisplay";
import type { IDisplayBinding } from "./prepare-read-authored-human-display/IDisplayBinding";
import type { IHeldDisplay } from "./prepare-read-authored-human-display/IHeldDisplay";
import { readDirectHeldInstants } from "./prepare-read-authored-human-display/readDirectHeldInstants";
import { prepareDirectHumanFrame } from "./prepareDirectHumanFrame";
import { preparePosedHumanFrame } from "./preparePosedHumanFrame";
import { prepareReadHumanDisplay } from "./prepareReadHumanDisplay";

/**
 * Read a settled display through each directly shown action's projected sample,
 * preparing every certified held second once before sampling begins.
 *
 * Follows ozz-animation's separation of prepared track data from stateless
 * playback reads (`guillaumeblanc/ozz-animation@744eb9d`, MIT,
 * `src/animation/runtime/sampling_job.cc`, `SamplingJob::Run`): held poses are
 * evaluated once during preparation and read without mutating state during
 * playback. An action with launches, sources, placement or follows, or a person
 * still settling, is read through its full composed posture instead. `copy`
 * gives every caller of a held second its own value.
 */
export function prepareReadAuthoredHumanDisplay<Sample>(
  person: IAutoMovieMotionHumanSegment.IPerson,
  requested: readonly AutoMovieHumanoidBone[] | undefined,
  project: (pose: IAutoMoviePose) => Sample,
  copy: (sample: Sample) => Sample,
): (t: number) => Sample {
  const { body } = person.performer;
  const posed: ReturnType<typeof preparePosedHumanFrame> =
    preparePosedHumanFrame(body);
  const settled: IAutoMovieMotionHumanSegment.IPerson["entered"] =
    person.entered;
  const standing: Sample | undefined =
    settled !== undefined &&
    (person.segments.length === 0 || person.segments[0]!.entryTime > 0)
      ? copy(project(person.standing))
      : undefined;
  let singleComposed: IAutoMovieMotionHumanComposed | undefined;
  let singleBinding: IDisplayBinding<Sample> | undefined;
  let bindings:
    | Map<IAutoMovieMotionHumanComposed, IDisplayBinding<Sample>>
    | undefined;
  if (settled !== undefined) {
    const lastIndex: number = person.segments.length - 1;
    for (let index: number = 0; index <= lastIndex; ++index) {
      const segment: IAutoMovieMotionHumanSegment = person.segments[index]!;
      if (
        !hasDirectHumanDisplay(person, segment, {
          start: segment.entryTime,
          end: segment.end,
        }) ||
        segment.motion.launches.length !== 0
      )
        continue;
      const tracks: readonly IAutoMovieMotionHumanPreparedTrack[] =
        segment.composed.motion.tracks;
      let direct: boolean = true;
      for (let tIndex: number = 0; tIndex < tracks.length; ++tIndex) {
        const track: IAutoMovieMotionHumanPreparedTrack = tracks[tIndex]!;
        if (
          track.type !== "prop" &&
          (track.source !== undefined ||
            (track.type === "posture" &&
              (track.placed !== undefined ||
                track.preparePlaced !== undefined ||
                track.stop !== undefined ||
                (track.follows?.length ?? 0) !== 0)))
        ) {
          direct = false;
          break;
        }
      }
      if (!direct) continue;
      const { composed } = segment;
      const projected: ReturnType<typeof prepareDirectHumanFrame> =
        requested === undefined
          ? undefined
          : prepareDirectHumanFrame(body, composed.motion, requested);
      const sample = (t: number): Sample =>
        project(
          projected === undefined
            ? posed(composed.read(t).posture)
            : projected(t),
        );
      const instants: readonly number[] = readDirectHeldInstants(
        segment,
        index === lastIndex ||
          person.segments[index + 1]!.entryTime > segment.end,
      );
      const held: IHeldDisplay<Sample>[] = new Array<IHeldDisplay<Sample>>(
        instants.length,
      );
      const idleFrom: number | undefined = person.idle?.moves(
        segment.end,
        person.segments[index + 1]?.entryTime ?? Infinity,
      )
        ? Math.max(composed.representative(segment.end), segment.entryTime)
        : undefined;
      for (let h: number = 0; h < instants.length; ++h) {
        const time: number = instants[h]!;
        if (time === idleFrom) {
          const { posture }: IAutoMovieMotionHumanComposed.IShown = composed.read(time);
          held[h] = { time, posture, sample: copy(project(posed(posture))) };
        } else held[h] = { time, sample: copy(sample(time)) };
      }
      const binding: IDisplayBinding<Sample> = {
        read: composed.read,
        representative: composed.representative,
        sample,
        held,
      };
      if (bindings !== undefined) {
        bindings.set(composed, binding);
      } else if (singleComposed === undefined) {
        singleComposed = composed;
        singleBinding = binding;
      } else {
        bindings = new Map<
          IAutoMovieMotionHumanComposed,
          IDisplayBinding<Sample>
        >();
        bindings.set(singleComposed, singleBinding!);
        bindings.set(composed, binding);
        singleComposed = undefined;
        singleBinding = undefined;
      }
    }
  }
  return prepareReadHumanDisplay(
    person,
    (time, segment, _channels, _near, _entering, held, requested) => {
      if (segment === undefined)
        return standing !== undefined &&
          person.ready === undefined &&
          person.entered === settled
          ? copy(standing)
          : project(person.standing);
      const { composed } = segment;
      const idle = person.idle;
      const quiet = idle?.at(segment.end, requested);
      const binding: IDisplayBinding<Sample> | undefined =
        person.ready === undefined && person.entered === settled
          ? bindings !== undefined
            ? bindings.get(composed)
            : composed === singleComposed
              ? singleBinding
              : undefined
          : undefined;
      const current: boolean =
        binding?.read === composed.read &&
        binding.representative === composed.representative;
      const cached: IHeldDisplay<Sample> | undefined = current &&
        (held || quiet !== undefined)
        ? binding!.held.find((sample): boolean => Object.is(sample.time, time))
        : undefined;
      if (quiet !== undefined) {
        const posture: IAutoMovieMotionHumanPosture =
          cached?.posture ?? composed.read(time).posture;
        return project(posed(idle!.add(posture, quiet)));
      }
      if (
        !current
      )
        return project(posed(composed.read(time).posture));
      return cached === undefined ? binding!.sample(time) : copy(cached.sample);
    },
  );
}
