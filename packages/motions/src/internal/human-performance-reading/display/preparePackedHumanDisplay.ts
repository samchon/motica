import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanSegment,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieTransform,
} from "@automovie/interface";

import { findHumanPersonSlot } from "../../action-placement";
import type { IHumanPoseBones } from "../../body-kinematics/IHumanPoseBones";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareReadAuthoredHumanDisplay } from "../../frame-composition/prepareReadAuthoredHumanDisplay";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { refuseHumanMissing } from "../refuseHumanMissing";
import type { IPackedHumanDisplay } from "./IPackedHumanDisplay";
import type { IPackedHumanDisplayDemand } from "./IPackedHumanDisplayDemand";
import type { IPackedHumanDisplayTrack } from "./IPackedHumanDisplayTrack";
import { PACKED_HUMAN_DISPLAY_STRIDE } from "./PACKED_HUMAN_DISPLAY_STRIDE";
import type { Show } from "./Show";

/**
 * Prepare each demanded performer's display rows once into flat typed arrays
 * matching the `#4795 §5` / `#4776` layout so playback reads contiguous numbers
 * with zero per-frame pose or FK evaluation and zero retained JS bone graphs.
 *
 * Mirrors ozz-animation's separation of prepared track sampling from playback
 * (`guillaumeblanc/ozz-animation@744eb9d`, MIT,
 * `src/animation/runtime/sampling_job.cc` and
 * `src/animation/runtime/local_to_model_job.cc`) and OpenUSD's `UsdSkelAnimation`.
 * Only the bones named in each performer's `order` are projected, and held
 * segments are sampled once via `prepareReadAuthoredHumanDisplay`.
 */
export function preparePackedHumanDisplay(
  self: IHumanPerformanceState,
  end: number,
  demand: IPackedHumanDisplayDemand,
  show: (subject: string) => Show | undefined = () => undefined,
): IAutoMovieResult<IPackedHumanDisplay, IAutoMovieMotionError, IPackedHumanDisplay | null> {
  const errors: IAutoMovieMotionError[] = [];
  const { rate, start, frames, duration }: IPackedHumanDisplayDemand = demand;
  const offsets: readonly number[] =
    demand.offsets === undefined || demand.offsets.length === 0
      ? [0]
      : [...demand.offsets];
  const float32: boolean = demand.precision === "float32";
  const sampleCount: number = offsets.length;
  const totalInstants: number = frames * sampleCount;
  const instants: number[] = new Array<number>(totalInstants);
  for (let f: number = 0; f < frames; ++f) {
    for (let s: number = 0; s < sampleCount; ++s) {
      const requested: number =
        duration !== undefined && f === frames - 1
          ? duration + offsets[s]! / rate
          : (f + offsets[s]!) / rate + start;
      instants[f * sampleCount + s] = Math.min(end, Math.max(0, requested));
    }
  }
  const tracks: IPackedHumanDisplayTrack[] = [];
  let bytes: number = 0;
  // Share prepared bone readers across performers sharing the same body and
  // bone order within this single preparation call.
  const boneResolvers: Map<
    IAutoMovieMotionHumanBody,
    Map<string, IHumanPoseBones>
  > = new Map();

  function resolverFor(
    body: IAutoMovieMotionHumanBody,
    order: readonly AutoMovieHumanoidBone[],
  ): IHumanPoseBones {
    let byOrder: Map<string, IHumanPoseBones> | undefined =
      boneResolvers.get(body);
    if (byOrder === undefined) {
      byOrder = new Map();
      boneResolvers.set(body, byOrder);
    }
    const key: string = order.join(",");
    let resolver: IHumanPoseBones | undefined = byOrder.get(key);
    if (resolver === undefined) {
      resolver = preparePoseBones(body, order);
      byOrder.set(key, resolver);
    }
    return resolver;
  }

  for (const row of demand.people) {
    const slot: number = findHumanPersonSlot(self, row.subject);
    if (slot < 0) {
      errors.push(toHumanMotionError(refuseHumanMissing(
        "performer",
        row.subject,
        self.people.map(
          (person: IAutoMovieMotionHumanSegment.IPerson): string =>
            person.performer.subject,
        ),
      )));
      continue;
    }
    const person: IAutoMovieMotionHumanSegment.IPerson = self.people[slot]!;
    const { body }: IAutoMovieMotionHumanSegment.IPerson["performer"] =
      person.performer;
    const order: readonly AutoMovieHumanoidBone[] = [...row.order];
    const orderLength: number = order.length;
    const rowsPerSample: number = orderLength + 1;
    const sampleStride: number = rowsPerSample * PACKED_HUMAN_DISPLAY_STRIDE;
    const boneIndices: Int32Array = new Int32Array(orderLength);
    for (let b: number = 0; b < orderLength; ++b)
      boneIndices[b] = AutoMovieEngineBoneIndex[order[b]!];
    const resolveBones: IHumanPoseBones = resolverFor(body, order);

    function packPoseInto(
      pose: IAutoMoviePose,
      target: Float64Array | Float32Array,
      sampleBase: number,
    ): void {
      const bones: IAutoMovieResolvedBones = resolveBones(pose);
      for (let b: number = 0; b < orderLength; ++b) {
        const bone: IAutoMovieResolvedBone | undefined =
          bones[boneIndices[b]!];
        if (bone === undefined) continue;
        const base: number = sampleBase + b * PACKED_HUMAN_DISPLAY_STRIDE;
        target[base] = bone.worldPosition.x;
        target[base + 1] = bone.worldPosition.y;
        target[base + 2] = bone.worldPosition.z;
        target[base + 3] = 0;
        target[base + 4] = bone.worldRotation.x;
        target[base + 5] = bone.worldRotation.y;
        target[base + 6] = bone.worldRotation.z;
        target[base + 7] = bone.worldRotation.w;
      }
      const rootBase: number =
        sampleBase + orderLength * PACKED_HUMAN_DISPLAY_STRIDE;
      const root: IAutoMovieTransform | null = pose.root;
      const compression: number = pose.compression ?? 0;
      if (root !== null) {
        target[rootBase] = root.translation.x;
        target[rootBase + 1] = root.translation.y;
        target[rootBase + 2] = root.translation.z;
        target[rootBase + 3] = compression;
        target[rootBase + 4] = root.rotation.x;
        target[rootBase + 5] = root.rotation.y;
        target[rootBase + 6] = root.rotation.z;
        target[rootBase + 7] = root.rotation.w;
      } else {
        target[rootBase + 3] = compression;
        target[rootBase + 7] = 1;
      }
    }

    const apply: Show | undefined = show(row.subject);
    const length: number = totalInstants * sampleStride;
    const values: Float64Array | Float32Array = float32
      ? new Float32Array(length)
      : new Float64Array(length);
    if (apply === undefined) {
      // During preparation (activeTarget === undefined), held samples allocate
      // one packed row slice each. During playback, moving samples write
      // directly into `values` at `activeOffset` with zero row allocation.
      let activeTarget: Float64Array | Float32Array | undefined;
      let activeOffset: number = 0;
      const readPacked: (t: number) => Float64Array | Float32Array | null =
        prepareReadAuthoredHumanDisplay<Float64Array | Float32Array | null>(
          person,
          order,
          (pose: IAutoMoviePose): Float64Array | Float32Array | null => {
            if (activeTarget !== undefined) {
              packPoseInto(pose, activeTarget, activeOffset);
              return null;
            }
            const packedRow: Float64Array | Float32Array = float32
              ? new Float32Array(sampleStride)
              : new Float64Array(sampleStride);
            packPoseInto(pose, packedRow, 0);
            return packedRow;
          },
          (
            packedRow: Float64Array | Float32Array | null,
          ): Float64Array | Float32Array | null => packedRow,
        );
      activeTarget = values;
      for (let sampleIdx: number = 0; sampleIdx < totalInstants; ++sampleIdx) {
        activeOffset = sampleIdx * sampleStride;
        const heldRow: Float64Array | Float32Array | null = readPacked(
          instants[sampleIdx]!,
        );
        if (heldRow !== null) values.set(heldRow, activeOffset);
      }
      activeTarget = undefined;
    } else {
      const readBaked: (t: number) => IAutoMoviePose =
        prepareReadAuthoredHumanDisplay<IAutoMoviePose>(
          person,
          undefined,
          (pose: IAutoMoviePose): IAutoMoviePose => pose,
          (pose: IAutoMoviePose): IAutoMoviePose => pose,
        );
      for (let sampleIdx: number = 0; sampleIdx < totalInstants; ++sampleIdx) {
        const instant: number = instants[sampleIdx]!;
        packPoseInto(
          apply(instant, readBaked(instant)),
          values,
          sampleIdx * sampleStride,
        );
      }
    }
    bytes += values.byteLength;
    tracks.push({
      subject: row.subject,
      rate,
      start,
      frames,
      ...(duration === undefined ? {} : { duration }),
      offsets,
      order,
      values,
    });
  }
  const value: IPackedHumanDisplay = { tracks, bytes };
  return errors.length === 0
    ? { success: true, value }
    : { success: false, value: tracks.length === 0 ? null : value, errors };
}
