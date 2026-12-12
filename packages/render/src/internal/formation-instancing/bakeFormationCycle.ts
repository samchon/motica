import {
  AutoMovieEngineModel,
  AutoMovieEngineMotionClip,
} from "@automovie/engine";
import type {
  IAutoMovieConstraintError,
  IAutoMovieFormationPoseTake,
  IAutoMovieGait,
  IAutoMovieKeyframe,
  IAutoMoviePose,
  IAutoMovieResult,
  IAutoMovieSkeleton,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderBakeFormationCycleProps } from "../../scene/IAutoMovieRenderBakeFormationCycleProps";
import type { IAutoMovieRenderFormationCycle } from "../../scene/IAutoMovieRenderFormationCycle";
import type { IAutoMovieRenderFormationCycleTake } from "../../scene/IAutoMovieRenderFormationCycleTake";
import type { IOwnedResource } from "../scene-assembly/IOwnedResource";
import { constructOwnedSceneResources } from "../scene-assembly/constructOwnedSceneResources";
import { prepareApplyPose } from "../skeletal-pose/prepareApplyPose";
import { FORMATION_CYCLE_SAMPLES } from "./FORMATION_CYCLE_SAMPLES";
import { formationCycleStride } from "./formationCycleStride";

/**
 * Bake one runtime model's whole repertoire into rigid part-matrix tables.
 *
 * `built` must already be at rest with its world matrices current, because
 * the merged instance geometry was baked from exactly those rest matrices:
 * what is stored per sample is `posed * rest⁻¹`, the transform that carries a
 * rest-space vertex to where the cycle puts it. The object is left at the
 * last sampled pose; callers extract geometry before baking, never after.
 *
 * The poses are the given pose takes
 * (`IAutoMovieRenderBakeFormationCycleProps.takes`, a performed member's
 * cycle) or, without them, come from {@link gaitMotion}, whose keyframe `i` of
 * `samples` sits exactly at cycle position `i / samples`. The loop-closing
 * duplicate is omitted because texture playback wraps the last column to the
 * first. This bake uses the pose writer from {@link prepareApplyPose}, as
 * named performers do, with default joint axes and no clinical rest
 * frames; a caller using different explicit axes/rest frames may therefore
 * obtain a different attitude at the same phase.
 *
 * The table is a sampled Float32 affine approximation, not an exact
 * continuous rigid rotation or a proof of no-slip foot contact. Its stride
 * uses the existing lowest-part trajectory heuristic. Returned take textures
 * transfer to the representation owner; a later take's refusal retires
 * earlier textures.
 */
export function bakeFormationCycle(
  input: IAutoMovieRenderBakeFormationCycleProps,
): IAutoMovieResult<IAutoMovieRenderFormationCycle | null, IAutoMovieConstraintError> {
  const skeleton: IAutoMovieSkeleton | null = input.model.skeleton;
  if (skeleton === null) return { success: true, value: null };

  // The cycles to bake: the given pose tables, or each gait of the model synthesised at even phases.
  const samples: number =
    input.takes?.find(({ poses }) => poses.length > 0)?.poses.length ??
    input.samples ??
    FORMATION_CYCLE_SAMPLES;
  const candidates: readonly IAutoMovieFormationPoseTake[] =
    input.takes ??
    AutoMovieEngineModel.gaits(input.model).map(
      (gait: IAutoMovieGait): IAutoMovieFormationPoseTake => ({
        gait: gait.name,
        periodSeconds: gait.period,
        poses: AutoMovieEngineMotionClip.prepareGaitMotion(
          skeleton.id,
          gait,
          samples,
        )(`${input.model.id}:${gait.name}`)
          .keyframes.slice(0, samples)
          .map((k: IAutoMovieKeyframe): IAutoMoviePose => k.pose),
      }),
    );
  const errors: IAutoMovieConstraintError[] = [];
  const names: Set<string> = new Set();
  const repeated: Set<string> = new Set();
  const sources: IAutoMovieFormationPoseTake[] = [];
  for (const [index, take] of candidates.entries()) {
    if (names.has(take.gait)) {
      repeated.add(take.gait);
      errors.push({
        domain: "constraint", kind: "type", severity: "error",
        path: `$input.takes[${index}].gait`, value: take.gait,
        expected: "A unique gait name",
        reason: `bakeFormationCycle: gait "${take.gait}" is declared more than once`,
        fix: "Keep one take for each gait name.",
      });
    }
    names.add(take.gait);
    if (samples < 1 || take.poses.length !== samples)
      errors.push({
        domain: "constraint", kind: "range", severity: "error",
        path: input.takes === undefined ? "$input.samples" : `$input.takes[${index}].poses`,
        value: take.poses.length,
        expected: `The common positive pose count of ${samples}`,
        reason: "bakeFormationCycle: every pose take holds the same positive count of poses",
        fix: "Sample the take at the same number of cycle phases as the admitted takes.",
      });
    if (take.periodSeconds <= 0)
      errors.push({
        domain: "constraint", kind: "range", severity: "error",
        path: `$input.takes[${index}].periodSeconds`, value: take.periodSeconds,
        expected: "A positive cycle duration in seconds",
        reason: `bakeFormationCycle: gait "${take.gait}" has a nonpositive cycle period`,
        fix: "Supply the positive duration represented by the take.",
      });
    if (samples > 0 && take.poses.length === samples && take.periodSeconds > 0)
      sources.push(take);
  }
  const admitted: IAutoMovieFormationPoseTake[] = repeated.size === 0
    ? sources : sources.filter(({ gait }): boolean => !repeated.has(gait));
  if (admitted.length === 0)
    return errors.length === 0 ? { success: true, value: null } : { success: false, value: null, errors };
  const rest: THREE.Matrix4[] = input.parts.map(
    (
      part: THREE.Mesh<
        THREE.BufferGeometry<
          THREE.NormalBufferAttributes,
          THREE.BufferGeometryEventMap
        >,
        | THREE.Material<THREE.MaterialEventMap>
        | THREE.Material<THREE.MaterialEventMap>[],
        THREE.Object3DEventMap
      >,
    ): THREE.Matrix4 => part.matrixWorld.clone().invert(),
  );
  // The point of a part that can meet the ground: the bottom of its own box,
  // in its own space, so the bake follows the surface a foot stands on rather
  // than the pivot it swings about.
  const soles: THREE.Vector3[] = input.parts.map(
    (
      part: THREE.Mesh<
        THREE.BufferGeometry<
          THREE.NormalBufferAttributes,
          THREE.BufferGeometryEventMap
        >,
        | THREE.Material<THREE.MaterialEventMap>
        | THREE.Material<THREE.MaterialEventMap>[],
        THREE.Object3DEventMap
      >,
    ): THREE.Vector3 => {
      part.geometry.computeBoundingBox();
      const box: THREE.Box3 = part.geometry.boundingBox!;
      return new THREE.Vector3(
        (box.min.x + box.max.x) / 2,
        box.min.y,
        (box.min.z + box.max.z) / 2,
      );
    },
  );
  const placePose = prepareApplyPose(input.built, skeleton);
  const takes: IAutoMovieRenderFormationCycleTake[] = constructOwnedSceneResources(
    (
      own: <Resource extends IOwnedResource>(
        resource: Resource,
      ) => Resource,
    ): {
      gait: string;
      strideMeters: number;
      periodSeconds: number;
      matrices: Float32Array<ArrayBuffer>;
      texture: THREE.DataTexture;
    }[] =>
      admitted.map(
        (
          take: IAutoMovieFormationPoseTake,
        ): {
          gait: string;
          strideMeters: number;
          periodSeconds: number;
          matrices: Float32Array<ArrayBuffer>;
          texture: THREE.DataTexture;
        } => {
          const matrices: Float32Array<ArrayBuffer> = new Float32Array(
            input.parts.length * 3 * samples * 4,
          );
          const tracks: THREE.Vector3[][] = input.parts.map(
            (): THREE.Vector3[] => [],
          );
          const posed: THREE.Matrix4 = new THREE.Matrix4();
          for (let sample: number = 0; sample < samples; ++sample) {
            placePose(take.poses[sample]!);
            input.built.object.updateMatrixWorld(true);
            input.parts.forEach(
              (
                part: THREE.Mesh<
                  THREE.BufferGeometry<
                    THREE.NormalBufferAttributes,
                    THREE.BufferGeometryEventMap
                  >,
                  | THREE.Material<THREE.MaterialEventMap>
                  | THREE.Material<THREE.MaterialEventMap>[],
                  THREE.Object3DEventMap
                >,
                index: number,
              ): void => {
                const elements: THREE.Matrix4Tuple = posed.multiplyMatrices(
                  part.matrixWorld,
                  rest[index]!,
                ).elements;
                for (let row: number = 0; row < 3; ++row)
                  for (let column: number = 0; column < 4; ++column)
                    matrices[
                      ((index * 3 + row) * samples + sample) * 4 + column
                    ] = elements[column * 4 + row]!;
                tracks[index]!.push(
                  soles[index]!.clone().applyMatrix4(part.matrixWorld),
                );
              },
            );
          }
          const texture: THREE.DataTexture = own(
            new THREE.DataTexture(
              matrices,
              samples,
              input.parts.length * 3,
              THREE.RGBAFormat,
              THREE.FloatType,
            ),
          );
          // Nearest sampling on purpose: linear filtering of 32-bit float textures is
          // an optional extension, and the two-step blend the shader performs itself
          // is the same arithmetic with none of the capability risk.
          texture.minFilter = THREE.NearestFilter;
          texture.magFilter = THREE.NearestFilter;
          texture.wrapS = THREE.ClampToEdgeWrapping;
          texture.wrapT = THREE.ClampToEdgeWrapping;
          texture.generateMipmaps = false;
          texture.colorSpace = THREE.NoColorSpace;
          texture.needsUpdate = true;
          return {
            gait: take.gait,
            strideMeters: take.strideMeters ?? formationCycleStride(tracks),
            periodSeconds: take.periodSeconds,
            matrices,
            texture,
          };
        },
      ),
  );
  const fallback: IAutoMovieRenderFormationCycleTake = takes[0]!;
  const value: IAutoMovieRenderFormationCycle = {
    samples,
    names: input.parts.map(
      (
        part: THREE.Mesh<
          THREE.BufferGeometry<
            THREE.NormalBufferAttributes,
            THREE.BufferGeometryEventMap
          >,
          | THREE.Material<THREE.MaterialEventMap>
          | THREE.Material<THREE.MaterialEventMap>[],
          THREE.Object3DEventMap
        >,
      ): string => part.name,
    ),
    takes: new Map(
      takes.map(
        (
          take: IAutoMovieRenderFormationCycleTake,
        ): readonly [string, IAutoMovieRenderFormationCycleTake] =>
          [take.gait, take] as const,
      ),
    ),
    fallback,
    active: fallback,
    uniforms: {
      automovieCycleTexture: { value: fallback.texture },
      automovieCycleSamples: { value: samples },
      automovieCycleRows: { value: input.parts.length * 3 },
      automovieCycleAdvance: { value: 0 },
      automovieCycleTurn: { value: 0 },
    },
  };
  return errors.length === 0 ? { success: true, value } : { success: false, value, errors };
}
