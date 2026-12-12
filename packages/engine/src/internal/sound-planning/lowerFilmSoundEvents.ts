import type {
  IAutoMovieComputeModelRestExtent,
  IAutoMovieConstraintError,
  IAutoMovieLowerFilmSoundEvents,
  IAutoMovieMixFilmSound,
  IAutoMovieModel,
  IAutoMoviePlaybackEntry,
  IAutoMovieProductionSoundEvent,
  IAutoMovieResult,
  IAutoMovieSoundPropagationProfile,
} from "@automovie/interface";

import { modelRestExtent } from "../model-rest-geometry/modelRestExtent";
import { prepareSoundPropagation } from "../sound-propagation/prepareSoundPropagation";
import { soundPropagationProfileFindings } from "../sound-propagation/soundPropagationProfileFindings";
import { productionSoundFinding } from "../sound-rendering/productionSoundFinding";
import { compareCodeUnits } from "../text-order/compareCodeUnits";
import type { IEntryFrameSpan } from "./IEntryFrameSpan";
import type { IShotSoundSource } from "./IShotSoundSource";
import type { ISoundOccurrence } from "./ISoundOccurrence";
import type { ISoundOccurrenceSample } from "./ISoundOccurrenceSample";
import { clonePropagationProfile } from "./clonePropagationProfile";
import { entryFrameSpan } from "./entryFrameSpan";
import { prepareShotSoundSource } from "./prepareShotSoundSource";
import { sampleSoundOccurrence } from "./sampleSoundOccurrence";
import { soundSeed } from "./soundSeed";

/**
 * Lower the sound events a film's played shots realize onto its frame grid.
 *
 * Each shot is prepared once and each occurrence sampled once, at its
 * shot-local second; every entry that plays the occurrence's frame places a
 * copy. An entry plays shot second `t` at output second
 * `start + (t - offset) / playbackRate`, and the event sounds on the frame
 * nearest it, so an occurrence whose frame lies outside the entry's frames is
 * omitted. Events are ordered by frame, then by id in code units.
 *
 * A malformed clock prevents lowering. An unresolvable shot, occurrence or
 * arrival contributes a finding and leaves independently admitted events.
 */
export function lowerFilmSoundEvents(
  props: IAutoMovieLowerFilmSoundEvents.IProps,
): IAutoMovieResult<IAutoMovieMixFilmSound.IEvents, IAutoMovieConstraintError, IAutoMovieMixFilmSound.IEvents | null> {
  const errors: IAutoMovieConstraintError[] = [];
  if (props.fps <= 0)
    errors.push(productionSoundFinding("range", "$input.fps", props.fps, "A positive frame rate",
      `Film "${props.film}" sound lowering needs a positive fps, but was ${props.fps}.`,
      "Supply the actual output frame rate.",
    ));
  if (!Number.isSafeInteger(props.totalFrames) || props.totalFrames < 0)
    errors.push(productionSoundFinding("range", "$input.totalFrames", props.totalFrames, "A nonnegative safe frame count",
      `Film "${props.film}" sound lowering needs a whole frame count in the safe integer range, but was ${props.totalFrames}.`,
      "Use the count of frames in the film's output schedule.",
    ));
  if (errors.length !== 0) return { success: false, value: null, errors };
  const profile: IAutoMovieSoundPropagationProfile | undefined =
    props.propagationProfile;
  const modelSizes: Map<IAutoMovieModel, number | null> = new Map();
  function modelSize(model: IAutoMovieModel): number | null {
    const known: number | null | undefined = modelSizes.get(model);
    if (known !== undefined) return known;
    const extent: IAutoMovieComputeModelRestExtent.IResult =
      modelRestExtent(model);
    const size: number | null =
      extent === null
        ? null
        : Math.max(
            extent.max.x - extent.min.x,
            extent.max.y - extent.min.y,
            extent.max.z - extent.min.z,
          );
    modelSizes.set(model, size);
    return size;
  }

  // Each placement owns its records, so no two events share a vector.
  function place(
    shot: string,
    occurrence: ISoundOccurrence,
    sample: ISoundOccurrenceSample,
    span: IEntryFrameSpan,
    frame: number,
    propagation: IAutoMovieProductionSoundEvent["propagation"],
  ): IAutoMovieProductionSoundEvent {
    const contact: IAutoMovieProductionSoundEvent.IContact | undefined =
      sample.contact;
    return {
      id: `${span.entry.entry}:${shot}:${occurrence.id}`,
      shot,
      event: occurrence.id,
      kind: occurrence.kind,
      frame,
      timeSeconds: frame / props.fps,
      emitter: { ...sample.emitter },
      listener: { ...sample.listener },
      distanceMeters: sample.distanceMeters,
      memberCount: sample.memberCount,
      spreadRadiusMeters: sample.spreadRadiusMeters,
      densityGain: sample.densityGain,
      pan: sample.pan,
      attenuation: sample.attenuation,
      ...(propagation === undefined ? {} : { propagation }),
      ...(contact === undefined
        ? {}
        : {
            contact: {
              ...contact,
              participants: contact.participants.map(
                (
                  participant: IAutoMovieProductionSoundEvent.IContactParticipant,
                ): IAutoMovieProductionSoundEvent.IContactParticipant => ({
                  ...participant,
                }),
              ),
            },
          }),
      seed: soundSeed(
        `${props.film}|${span.entry.entry}|${shot}|${occurrence.id}|${frame}`,
      ),
    };
  }

  // Every entry of a shot, in film order, so one preparation serves them all.
  const played: Map<string, IEntryFrameSpan[]> = new Map();
  for (const entry of props.entries) {
    const span: IEntryFrameSpan = entryFrameSpan(
      entry,
      props.fps,
      props.totalFrames,
    );
    const spans: IEntryFrameSpan[] | undefined = played.get(entry.shot);
    if (spans === undefined) played.set(entry.shot, [span]);
    else spans.push(span);
  }

  const events: IAutoMovieProductionSoundEvent[] = [];
  let profileFindings: readonly IAutoMovieConstraintError[] | undefined;
  for (const [shot, spans] of played) {
    const shotPath: string = `$input.shots[${JSON.stringify(shot)}]`;
    const declared: IAutoMovieLowerFilmSoundEvents.IShot | undefined =
      props.shots.get(shot);
    if (declared === undefined) {
      errors.push(productionSoundFinding("coverage", shotPath, shot, "A compiled sound source for the played shot",
        `Film "${props.film}" plays shot "${shot}", which its sound lowering does not declare.`,
        "Supply the played shot's compiled sound source.",
      ));
      continue;
    }
    const prepared: ReturnType<typeof prepareShotSoundSource> = prepareShotSoundSource(
      shot,
      declared,
      modelSize,
    );
    if (!prepared.success)
      errors.push(...prepared.errors.map((finding): IAutoMovieConstraintError => ({
        ...finding, path: `${shotPath}${finding.path.slice("$input".length)}`,
      })));
    const source: IShotSoundSource | null = prepared.value;
    if (source === null) continue;
    for (const occurrence of source.occurrences) {
      let sample: ISoundOccurrenceSample | undefined;
      for (const span of spans) {
        const entry: IAutoMoviePlaybackEntry = span.entry;
        const frame: number = Math.round(
          (entry.start +
            (occurrence.time - entry.offset) / (entry.playbackRate ?? 1)) *
            props.fps,
        );
        if (frame < span.first || frame >= span.end) continue;
        if (sample === undefined) {
          const measured: ReturnType<typeof sampleSoundOccurrence> =
            sampleSoundOccurrence(occurrence, source.listenerAt);
          if (!measured.success) {
            errors.push(...measured.errors.map((finding): IAutoMovieConstraintError => ({
              ...finding, path: `${shotPath}${finding.path.slice("$input".length)}`,
              location: { ...finding.location, filmTime: frame / props.fps },
            })));
            break;
          }
          sample = measured.value;
        }
        let propagation: IAutoMovieProductionSoundEvent["propagation"] = undefined;
        if (profile !== undefined) {
          if (profileFindings === undefined) {
            profileFindings = soundPropagationProfileFindings(profile);
            errors.push(...profileFindings.map((finding): IAutoMovieConstraintError => ({
              ...finding, path: finding.path.replace("$input.profile", "$input.propagationProfile"),
            })));
          }
          if (profileFindings.length !== 0) continue;
          const planned: ReturnType<typeof prepareSoundPropagation> = prepareSoundPropagation({
            distanceMeters: sample.rmsDistanceMeters,
            emissionFrame: frame,
            segmentEndFrame: span.end,
            fps: props.fps,
            totalFrames: props.totalFrames,
            profile,
          }, profileFindings);
          if (!planned.success) {
            for (const finding of planned.errors)
              errors.push({
                ...finding,
                path: `${shotPath}${occurrence.path.slice("$input".length)}`,
                location: { ...finding.location, filmTime: frame / props.fps, point: sample.emitter },
              });
            continue;
          }
          propagation = planned.value;
        }
        events.push(place(shot, occurrence, sample, span, frame, propagation));
      }
    }
  }
  events.sort(
    (
      left: IAutoMovieProductionSoundEvent,
      right: IAutoMovieProductionSoundEvent,
    ): number => left.frame - right.frame || compareCodeUnits(left.id, right.id),
  );
  const value: IAutoMovieMixFilmSound.IEvents = {
    events,
    ...(profile === undefined || (profileFindings?.length ?? 0) !== 0
      ? {}
      : { propagationProfile: clonePropagationProfile(profile) }),
  };
  return errors.length === 0
    ? { success: true, value }
    : { success: false, value: events.length === 0 ? null : value, errors };
}
