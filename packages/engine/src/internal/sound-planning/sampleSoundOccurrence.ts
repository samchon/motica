import type {
  IAutoMovieResolvedCamera,
  IAutoMovieConstraintError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { inverse } from "../rotation/quaternion/inverse";
import { rotateVector } from "../rotation/quaternion/rotateVector";
import { clamp } from "../scalar-arithmetic/scalarArithmetic/clamp";
import { length } from "../vectors/vector3/length";
import { subtract } from "../vectors/vector3/subtract";
import type { IReadSoundOccurrence } from "./IReadSoundOccurrence";
import type { ISoundOccurrence } from "./ISoundOccurrence";
import type { ISoundOccurrenceSample } from "./ISoundOccurrenceSample";

/**
 * Sample one occurrence at its shot-local second against the shot camera.
 *
 * The listener is not `distanceMeters` from a source that has size: it is that
 * far from the centroid. The root-mean-square distance to the source's members
 * replaces it, and serves the pan and the attenuation from one number; that
 * substitution is the whole of the extended-source model.
 */
export function sampleSoundOccurrence(
  occurrence: ISoundOccurrence,
  listenerAt: (time: number) => IAutoMovieResolvedCamera,
): IAutoMovieResult<ISoundOccurrenceSample, IAutoMovieConstraintError, null> {
  const read: ReturnType<ISoundOccurrence["read"]> = occurrence.read();
  if (!read.success) return read;
  const listener: IAutoMovieResolvedCamera = listenerAt(occurrence.time);
  const { mass, contact }: IReadSoundOccurrence = read.value;
  const delta: IAutoMovieVector3 = subtract(mass.centroid, listener.position);
  const distanceMeters: number = length(delta);
  const local: IAutoMovieVector3 = rotateVector(
    inverse(listener.rotation),
    delta,
  );
  const spreadRadiusMeters: number = Math.sqrt(mass.variance);
  const rmsDistanceMeters: number = Math.hypot(
    distanceMeters,
    spreadRadiusMeters,
  );
  return { success: true, value: {
    emitter: mass.centroid,
    listener: listener.position,
    distanceMeters,
    memberCount: mass.count,
    spreadRadiusMeters,
    rmsDistanceMeters,
    densityGain: Math.sqrt(mass.count),
    pan: clamp(local.x / Math.max(rmsDistanceMeters, 1e-9), -1, 1),
    attenuation: 1 / (1 + 0.08 * rmsDistanceMeters * rmsDistanceMeters),
    ...(contact === undefined ? {} : { contact: contact() }),
  } };
}
