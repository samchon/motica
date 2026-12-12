import type { IAutoMovieRenderObservePlacedSceneCheck } from "../../scene/IAutoMovieRenderObservePlacedSceneCheck";
import type { IAutoMovieRenderSelectPlacedChecksProps } from "../../scene/IAutoMovieRenderSelectPlacedChecksProps";

/** Support and grip declarations available to the collision subdivision reader. */
export const PLACED_CONTACT_ROLES: WeakMap<
  readonly IAutoMovieRenderObservePlacedSceneCheck[],
  Pick<IAutoMovieRenderSelectPlacedChecksProps, "scene" | "supports" | "grips">
> = new WeakMap();
