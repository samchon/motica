import type {
  IAutoMovieMaterial,
  IAutoMovieRenderTextureResidency,
  IAutoMovieShot,
} from "@automovie/interface";
import type * as THREE from "three";

import type { IApplyMaterialShaderPatchesPatch } from "../internal/material-textures/IApplyMaterialShaderPatchesPatch";
import { addRenderShaderPatch } from "../internal/material-textures/addRenderShaderPatch";
import { applyPracticalSurfaceMaterials as applyPracticalSurfaceMaterialsImplementation } from "../internal/material-textures/applyPracticalSurfaceMaterials";
import { applyRenderShaderPatches } from "../internal/material-textures/applyRenderShaderPatches";
import { buildRenderMaterial } from "../internal/material-textures/buildRenderMaterial";
import { createDefaultRenderMaterial } from "../internal/material-textures/createDefaultRenderMaterial";
import { readMaterialTextureSources as readMaterialTextureSourcesImplementation } from "../internal/material-textures/readMaterialTextureSources";
import type { IAutoMovieRenderMaterialShaderPatch } from "./IAutoMovieRenderMaterialShaderPatch";
import type { IAutoMovieRenderModelObject } from "./IAutoMovieRenderModelObject";
import type { AutoMovieRenderTextureResolver } from "./AutoMovieRenderTextureResolver";

/** Public operations for Auto Movie Render Material. */
export namespace AutoMovieRenderMaterial {
  /** Scene state and previously retained observations for one texture scope. */
  export interface IReadMaterialTextureSourcesProps {
    /** Stable scope that groups the renderer observations. */
    scope: string;
    /** Renderer whose extensions determine the area-light texture sources. */
    renderer: IReadMaterialTextureSourcesPropsRenderer;
    /** Scene whose live material textures are observed. */
    scene: THREE.Scene;
    /** Earlier rows retained by the caller for the same renderer. */
    retained?: readonly NonNullable<
      IAutoMovieRenderTextureResidency["runtimeTextures"]
    >[number][];
  }

  /** The renderer object of {@link IReadMaterialTextureSourcesProps}. */
  export type IReadMaterialTextureSourcesPropsRenderer = {
    /** Selects float area-light tables when `OES_texture_float_linear` exists. */
    extensions: Pick<THREE.WebGLRenderer["extensions"], "has">;
  };

  /** One patch operation applied to the same caller-owned shader value. */
  export interface IShaderPatchApplication<Shader> {
    /** Update the shader in place after any earlier patches have run. */
    apply: (shader: Shader) => void;
  }

  /** Build one owned Three physical material for a canonical material record. */
  export function build(
    material: IAutoMovieMaterial,
    resolveTexture?: AutoMovieRenderTextureResolver,
  ): THREE.MeshPhysicalMaterial {
    return buildRenderMaterial(material, resolveTexture);
  }

  /** Register a material shader patch in stable key order. */
  export function addShaderPatch(
    material: THREE.Material,
    patch: IAutoMovieRenderMaterialShaderPatch,
  ): void {
    addRenderShaderPatch(material, patch);
  }

  /** Apply shader patch operations in registration order. */
  export function applyShaderPatches<Shader>(
    patches: readonly IApplyMaterialShaderPatchesPatch<Shader>[],
    shader: Shader,
  ): void {
    applyRenderShaderPatches(patches, shader);
  }

  /**
   * Apply an admitted shot's practical surface cues to built prop instances.
   *
   * Before drawing a frame of the shot, call this with its shot-local seconds
   * in [0, duration). Resolve scene node ids to the distinct model objects
   * mounted for those placements, for example by keeping the results supplied
   * to buildScene. Resolve each model-scoped material id to a prepared,
   * geometry- compatible material for that node and part. The host can use
   * AutoMovieRenderMaterial.build with its existing texture resolver and
   * retains ownership of those materials and textures. An initial key can
   * select the part's original material by supplying that same reference.
   *
   * This updates only tracked parts. When reusing a mounted scene across shots,
   * restore its staged materials or author opening tracks for parts whose prior
   * shot changed their material.
   *
   * @throws {RangeError} The tracked shot sample is outside its local interval.
   * @throws {Error} A target has no distinct single-material mesh, or its
   *   selected variant is unavailable.
   */
  export function applyPracticalSurfaceMaterials(
    shot: IAutoMovieShot,
    seconds: number,
    resolveNode: (node: string) => IAutoMovieRenderModelObject | undefined,
    resolveMaterial: (
      node: string,
      part: string,
      material: string,
    ) => THREE.Material | undefined,
  ): void {
    applyPracticalSurfaceMaterialsImplementation(
      shot,
      seconds,
      resolveNode,
      resolveMaterial,
    );
  }

  /**
   * Neutral linear-gray rough dielectric used for a part without a material.
   * Caller owns this new material; no decoded texture or shader table is
   * acquired.
   */
  export function createDefault(): THREE.MeshStandardMaterial {
    return createDefaultRenderMaterial();
  }

  /**
   * Read actual implicit material and area-light lookup objects for one scope.
   * Shader factories publish the same Texture reference they bind. The area
   * pair follows WebGLLights' real extension choice without initializing
   * tables. Caller-retained rows belong to this same renderer, survive material
   * removal, and are dropped only after actual texture/context release. Current
   * scope use labels are replaced on each observation; obsolete rows remain
   * retained-only. Each row follows an actual Texture wrapper, not mutable
   * UUIDs. Distinct wrappers retain their own current upload keys; the engine
   * shares equivalent Source/key pairs. Reobserving one wrapper replaces its
   * old state, matching native cache-key reference retirement after upload.
   * This is a reachable current-state bound; a host requiring upload-transition
   * peak storage supplies the previous phase separately until that phase's
   * native release is observed. These are reachable-storage bounds, never a
   * claim of current GLuint count. No shader, texture state or GPU lifetime is
   * changed by the observation.
   */
  export function readMaterialTextureSources(
    props: AutoMovieRenderMaterial.IReadMaterialTextureSourcesProps,
  ): NonNullable<IAutoMovieRenderTextureResidency["runtimeTextures"]>[number][] {
    return readMaterialTextureSourcesImplementation(props);
  }
}
