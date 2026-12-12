import { buildInstancedInstanceSet as buildInstancedInstanceSetInternal } from "../internal/formation-instancing/buildInstancedInstanceSet";
import { reportSceneRetirement } from "../internal/scene-assembly/reportSceneRetirement";
import type { IAutoMovieRenderBuildInstancedInstanceSetProps } from "./IAutoMovieRenderBuildInstancedInstanceSetProps";
import type { IAutoMovieRenderInstanceSetViewerObject } from "./IAutoMovieRenderInstanceSetViewerObject";

/** Public operations for Auto Movie Render Instance Set. */
export namespace AutoMovieRenderInstanceSet {
  /**
   * Build one non-formation crowd, vegetation, prop, facade, or ornament set.
   *
   * Matrices, colors, scales, and numeric trait attributes are regenerated from
   * compact runtime data. No slot is promoted into a scene node: a set of a
   * hundred thousand members holds one batch per chunk, prototype and LOD tier,
   * and each member costs one instance matrix rather than one object.
   *
   * A prototype is either a portable model the builder flattens or a
   * host-loaded object; passing `prototypeObjects` is what lets a registered
   * static glTF be the prototype, and it is flattened by the same rigid path a
   * portable model takes. Rigid is the whole condition: a skinned, morphed, or
   * multi-material source mesh is refused by name rather than instanced as
   * something else. Generated prototype materials are owned and reused as white
   * instance-only variants; loaded prototype materials are borrowed and cloned
   * before whitening.
   *
   * The Medieval Manor's instance consumer calls this builder during
   * scene assembly and supplies a camera-update route. Its website also bakes
   * supported meshes before mounting; this source connection establishes
   * neither an observed instanced frame nor compiled-shot capture integration.
   */
  export function buildInstancedInstanceSet(
    input: IAutoMovieRenderBuildInstancedInstanceSetProps,
  ): IAutoMovieRenderInstanceSetViewerObject {
    const built: ReturnType<typeof buildInstancedInstanceSetInternal> = buildInstancedInstanceSetInternal(input);
    if (built.success) return built.value;
    const error: Error = new Error(built.errors[0]!.reason);
    reportSceneRetirement(built.value === null ? [] : [(): void => built.value!.dispose()], { error });
    throw error;
  }

  /** Prepare the instance set and retain independently admitted prototypes. */
  export function prepareInstancedInstanceSet(
    input: IAutoMovieRenderBuildInstancedInstanceSetProps,
  ): ReturnType<typeof buildInstancedInstanceSetInternal> {
    return buildInstancedInstanceSetInternal(input);
  }
}
