import type { AutoMovieEnginePopulationFormation } from "@automovie/engine";
import type {
  IAutoMovieFormationCadenceSegment,
  IAutoMovieGait,
  IAutoMovieModel,
} from "@automovie/interface";
import type * as THREE from "three";

import { applyFormationCycleCadence as applyFormationCycleCadenceImplementation } from "../internal/formation-instancing/applyFormationCycleCadence";
import { applyFormationCycleMaterial as applyFormationCycleMaterialImplementation } from "../internal/formation-instancing/applyFormationCycleMaterial";
import { bakeFormationCycle as bakeFormationCycleImplementation } from "../internal/formation-instancing/bakeFormationCycle";
import { createFormationCycleShadowMaterials as createFormationCycleShadowMaterialsImplementation } from "../internal/formation-instancing/createFormationCycleShadowMaterials";
import { prepareApplyFormationCycleCadence as prepareApplyFormationCycleCadenceImplementation } from "../internal/formation-instancing/prepareApplyFormationCycleCadence";
import { readBoundFormationCycle } from "../internal/formation-instancing/readBoundFormationCycle";
import { readFormationCycleGait } from "../internal/formation-instancing/readFormationCycleGait";
import { reportSceneRetirement } from "../internal/scene-assembly/reportSceneRetirement";
import type { IAutoMovieRenderBakeFormationCycleProps } from "./IAutoMovieRenderBakeFormationCycleProps";
import type { IAutoMovieRenderFormationCadence } from "./IAutoMovieRenderFormationCadence";
import type { IAutoMovieRenderFormationCycle } from "./IAutoMovieRenderFormationCycle";
import type { IAutoMovieRenderFormationCycleTake } from "./IAutoMovieRenderFormationCycleTake";

/** Public operations for Auto Movie Render Formation Cycle. */
export namespace AutoMovieRenderFormationCycle {
  /** Owned depth and distance projections for one cycle tier and its palette. */
  export type IShadowMaterials = {
    /** Depth projection used by directional and spot shadow maps. */
    depth: THREE.MeshDepthMaterial;
    /** Distance projection used by point light shadow maps. */
    distance: THREE.MeshDistanceMaterial;
    /**
     * Select the palette identity before drawing with the corresponding
     * material.
     */
    beforeDraw: (
      /** Shadow material selected for this draw. */
      material: THREE.Material,
      /** Beauty material represented by the geometry group. */
      paletteMaterial: THREE.Material,
    ) => void;
    /** Dispose both owned projection materials through resource retirement. */
    dispose: () => void;
  };

  /** Create this cycle tier's owned shadow projections and palette selector. */
  export function createFormationCycleShadowMaterials(
    cycle: IAutoMovieRenderFormationCycle,
    palette: readonly THREE.Material[],
  ): IShadowMaterials {
    return createFormationCycleShadowMaterialsImplementation(cycle, palette);
  }

  /**
   * The cycle a runtime model performs by default, or null when it performs
   * none.
   *
   * A gait is declarative profile data ({@link IAutoMovieGait}): per-limb phase,
   * duty and amplitude, the same rows the engine synthesises a named
   * performer's locomotion from. The first declared one is what a unit performs
   * until a cue calls for another.
   *
   * Returns null only when no profile declares gaits. This lookup does not
   * check for a skeleton; bakeFormationCycle owns whether that model can be
   * animated. The returned gait remains borrowed from the first nonempty
   * profile list.
   */
  export function formationCycleGait(
    model: IAutoMovieModel,
  ): IAutoMovieGait | null {
    return readFormationCycleGait(model);
  }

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
   * cycle) or, without them, come from {@link AutoMovieEngineMotionClip.prepareGaitMotion}, whose keyframe `i` of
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
  ): IAutoMovieRenderFormationCycle | null {
    const baked: ReturnType<typeof bakeFormationCycleImplementation> = bakeFormationCycleImplementation(input);
    if (baked.success) return baked.value;
    const error: Error = new Error(baked.errors[0]!.reason);
    reportSceneRetirement(
      baked.value === null ? [] : [...baked.value.takes.values()].map(
        (take: IAutoMovieRenderFormationCycleTake): (() => void) => (): void => take.texture.dispose(),
      ),
      { error },
    );
    throw error;
  }

  /** Bake valid takes and locate those that cannot use the cycle's common sample grid. */
  export function prepareFormationCycle(
    input: IAutoMovieRenderBakeFormationCycleProps,
  ): ReturnType<typeof bakeFormationCycleImplementation> {
    return bakeFormationCycleImplementation(input);
  }

  /**
   * Write one unit's current cadence into the cells its materials read.
   *
   * Cadence integration selects a take and absolute advance/turn, then writes
   * two float cells and one texture cell per tier without per-member mutation.
   * This describes cadence uniforms only; culling, instance transforms and
   * draws remain additional work, and final pixels also depend on host scene
   * state.
   */
  export function applyFormationCycleCadence(
    cycle: IAutoMovieRenderFormationCycle,
    segments: readonly IAutoMovieFormationCadenceSegment[],
  ): IAutoMovieRenderFormationCadence {
    return applyFormationCycleCadenceImplementation(cycle, segments);
  }

  /** Prepare this tier's completed cadence history and its live uniform write. */
  export function prepareApplyFormationCycleCadence(
    cycle: IAutoMovieRenderFormationCycle,
    segments: AutoMovieEnginePopulationFormation.IFormationCadenceReader,
  ): (t: number) => void {
    return prepareApplyFormationCycleCadenceImplementation(cycle, segments);
  }

  /**
   * Read the cycle bound by the Viewer formation owner, or null when absent.
   * The metadata is an internal typed handoff; arbitrary foreign userData
   * values are not structurally admitted by this lookup.
   */
  export function formationCycleOf(
    object: THREE.Object3D,
  ): IAutoMovieRenderFormationCycle | null {
    return readBoundFormationCycle(object);
  }

  /**
   * Teach one material to place its vertices at each member's own cycle
   * position.
   *
   * Injection rather than a bespoke material, because a formation is drawn by
   * more than one material over a shot's life: the lit beauty material, and the
   * shadow depth/distance materials and depth, normal, mask and outline
   * overrides a guide pass swaps in. A pass that kept the rest pose while
   * beauty marched would make a review frame describe a film that does not
   * exist, so every one of them goes through here.
   *
   * The transform is applied in model space, before three's own instancing step
   * consumes `transformed`, so the member is posed and then placed rather than
   * the other way round. Normals are rotated by the same matrix, which keeps
   * the shading and the silhouette shells honest about the moving surface.
   *
   * The bake stores affine part transforms in three Float32 texture rows.
   * Shader interpolation blends adjacent matrices, so rotations are
   * approximated and can lose orthogonality between samples. The injection is
   * the material's shader patch `automovie-formation-cycle`, composed with its
   * other patches; applying it again, with this cycle or another, replaces it
   * rather than injecting twice.
   */
  export function applyFormationCycleMaterial(
    material: THREE.Material,
    cycle: IAutoMovieRenderFormationCycle,
  ): void {
    applyFormationCycleMaterialImplementation(material, cycle);
  }
}
