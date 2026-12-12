import type { IBuildInstancedFormationProps } from "../internal/formation-instancing/IBuildInstancedFormationProps";
import { buildInstancedFormation as buildInstancedFormationInternal } from "../internal/formation-instancing/buildInstancedFormation";
import type { IAutoMovieRenderFormationViewerObject } from "./IAutoMovieRenderFormationViewerObject";

/** Public operations for Auto Movie Render Formation. */
export namespace AutoMovieRenderFormation {
  /** Build one compact formation as chunked instance batches. */
  export function buildInstancedFormation(
    input: IBuildInstancedFormationProps,
  ): IAutoMovieRenderFormationViewerObject {
    const built: ReturnType<typeof buildInstancedFormationInternal> = buildInstancedFormationInternal(input);
    if (built.success) return built.value;
    throw new Error(built.errors[0]!.reason);
  }

  /** Prepare all of a formation's required tiers or return their original findings. */
  export function prepareInstancedFormation(
    input: IBuildInstancedFormationProps,
  ): ReturnType<typeof buildInstancedFormationInternal> {
    return buildInstancedFormationInternal(input);
  }
}
