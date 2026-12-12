import type {
  IAutoMovieCamera,
  IAutoMovieCompiledShotSource,
  IAutoMovieConstraintError,
  IAutoMovieFootfall,
  IAutoMovieLowerFilmSoundEvents,
  IAutoMovieModel,
  IAutoMoviePreparedSpace,
  IAutoMovieProductionSoundEvent,
  IAutoMovieResult,
  IAutoMovieSampledChannel,
  IAutoMovieShotEventContract,
} from "@automovie/interface";

import { AutoMovieEngineSpace } from "../../space/AutoMovieEngineSpace";
import { prepareResolveCameraAt } from "../camera-moves/prepareResolveCameraAt";
import { deriveProductionSoundContact } from "../contact-foley/deriveProductionSoundContact";
import { prepareDeriveProductionSoundFootfall } from "../contact-foley/prepareDeriveProductionSoundFootfall";
import type { ISampleClipSequence } from "../keyframes/clip-playback/ISampleClipSequence";
import { productionSoundFinding } from "../sound-rendering/productionSoundFinding";
import { prepareSampleClipSequence } from "../keyframes/clip-playback/prepareSampleClipSequence";
import type { ISoundSubjectSample } from "../spatial-sound/ISoundSubjectSample";
import { prepareSampleSoundSubject } from "../spatial-sound/prepareSampleSoundSubject";
import type { IShotSoundSource } from "./IShotSoundSource";
import type { ISoundOccurrence } from "./ISoundOccurrence";
import { resolveSourceMass } from "./resolveSourceMass";

/**
 * Prepare a shot's audible occurrences once: each realized event sample with
 * its declared kind and subjects, and each recorded footfall as a contact of
 * the foot with the surface under it.
 *
 * An occurrence derives its source mass and contact only when read.
 *
 * Missing cameras prevent spatial sampling. Undeclared samples leave the
 * independent occurrences in the prepared shot.
 */
export function prepareShotSoundSource(
  shot: string,
  declared: IAutoMovieLowerFilmSoundEvents.IShot,
  modelSize: (model: IAutoMovieModel) => number | null,
): IAutoMovieResult<IShotSoundSource, IAutoMovieConstraintError, IShotSoundSource | null> {
  const compiled: IAutoMovieCompiledShotSource = declared.compiled;
  const camera: IAutoMovieCamera | undefined = compiled.scene.cameras.find(
    (candidate: IAutoMovieCamera): boolean =>
      candidate.id === compiled.shot.camera,
  );
  if (camera === undefined)
    return { success: false, value: null, errors: [productionSoundFinding(
      "coverage", "$input.compiled.shot.camera", compiled.shot.camera,
      "A staged camera to serve as the listener",
      `Sound lowering cannot find shot "${shot}" camera "${compiled.shot.camera}".`,
      "Bind the shot to one of its staged cameras.",
    )] };
  const objects: ISampleClipSequence = prepareSampleClipSequence(
    compiled.shot.objectMotions,
  );
  const readers: Map<string, ReturnType<typeof prepareSampleSoundSubject>> =
    new Map();
  function reader(
    subject: string,
  ): ReturnType<typeof prepareSampleSoundSubject> {
    let read: ReturnType<typeof prepareSampleSoundSubject> | undefined =
      readers.get(subject);
    if (read === undefined) {
      read = prepareSampleSoundSubject(compiled, subject, objects.keys);
      readers.set(subject, read);
    }
    return read;
  }

  const errors: IAutoMovieConstraintError[] = [];
  const occurrences: ISoundOccurrence[] = [];
  for (const [index, sample] of compiled.eventSamples.entries()) {
      const path: string = `$input.compiled.eventSamples[${index}]`;
      const eventIndex: number = declared.contract.events.findIndex(
        (candidate: IAutoMovieShotEventContract): boolean => candidate.id === sample.id,
      );
      if (eventIndex < 0) {
        errors.push(productionSoundFinding("type", `${path}.id`, sample.id,
          "An event declared in the shot contract",
          `Compiled shot "${shot}" sampled undeclared event "${sample.id}".`,
          "Recompile the shot from the contract that declares the performed event.",
        ));
        continue;
      }
      const event: IAutoMovieShotEventContract = declared.contract.events[eventIndex]!;
      const subjects: ReturnType<typeof prepareSampleSoundSubject>[] =
        event.subjects.map(reader);
      occurrences.push({
        id: event.id,
        kind: event.kind,
        time: sample.time,
        path,
        read: (): ReturnType<ISoundOccurrence["read"]> => {
          const channels: readonly (IAutoMovieSampledChannel | undefined)[] =
            objects.sample(sample.time);
          const current: (ISoundSubjectSample | undefined)[] = subjects.map(
            (
              read: ReturnType<typeof prepareSampleSoundSubject>,
            ): ISoundSubjectSample | undefined => read(sample.time, channels),
          );
          const mass: ReturnType<typeof resolveSourceMass> = resolveSourceMass(
            compiled, event.subjects, current, `$input.contract.events[${eventIndex}].subjects`,
          );
          if (!mass.success) return mass;
          return { success: true, value: {
            mass: mass.value,
            ...(event.kind === "contact"
              ? {
                  contact: (): IAutoMovieProductionSoundEvent.IContact =>
                    deriveProductionSoundContact(
                      compiled,
                      event,
                      sample.time,
                      modelSize,
                      objects,
                      subjects,
                      current,
                    ),
                }
              : {}),
          } };
        },
      });
  }

  const footfalls: readonly IAutoMovieFootfall[] =
    compiled.shot.footfalls ?? [];
  if (footfalls.length !== 0) {
    // One prepared space serves every footfall of the shot.
    const space: IAutoMovieCompiledShotSource["scene"]["space"] =
      compiled.scene.space;
    const prepared: IAutoMoviePreparedSpace | null =
      space === undefined || space === null
        ? null
        : AutoMovieEngineSpace.prepareSpace(space);
    const contact: (
      footfall: IAutoMovieFootfall,
    ) => IAutoMovieProductionSoundEvent.IContact =
      prepareDeriveProductionSoundFootfall(compiled, prepared);
    for (const [index, footfall] of footfalls.entries())
      occurrences.push({
        id: footfall.id,
        kind: "contact",
        time: footfall.time,
        path: `$input.compiled.shot.footfalls[${index}]`,
        read: (): ReturnType<ISoundOccurrence["read"]> => ({ success: true, value: {
          mass: { centroid: footfall.point, count: 1, variance: 0 },
          contact: (): IAutoMovieProductionSoundEvent.IContact =>
            contact(footfall),
        } }),
      });
  }

  const value: IShotSoundSource = {
    occurrences,
    listenerAt: prepareResolveCameraAt(
      camera.transform,
      compiled.shot.cameraMotion,
      camera.id,
    ),
  };
  return errors.length === 0 ? { success: true, value } : { success: false, value, errors };
}
