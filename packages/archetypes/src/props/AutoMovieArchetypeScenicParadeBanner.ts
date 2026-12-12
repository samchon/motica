import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { ScenicParadeBannerAffordance } from "../internal/handheld-accessories/ScenicParadeBannerAffordance";
import type { ScenicParadeBannerDimension } from "../internal/handheld-accessories/ScenicParadeBannerDimension";
import { createScenicParadeBannerArchetype } from "../internal/handheld-accessories/createScenicParadeBannerArchetype";

/** Constructs the scenic parade banner archetype from its recipe. */
export namespace AutoMovieArchetypeScenicParadeBanner {
  /**
   * A wide parade banner carried as one rigid prop by two performers. The pole
   * bases sit at local Y zero and the panel faces +Z. Use leftGrip on the
   * negative-X pole and rightGrip on the positive-X pole as separate carrier
   * sites on the same motion prop. The face site marks the panel center and spans
   * the panel's front, read with model `+Y` up.
   *
   * @param params Fixed set dimensions in metres and kilograms, and an optional
   *   scene-unique id.
   * @param seed Draws any omitted dimensions. Without a seed, use each band's
   *   midpoint.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeScenicParadeBanner.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<ScenicParadeBannerAffordance, ScenicParadeBannerDimension> {
    return createScenicParadeBannerArchetype(params, seed);
  }

  /*
   * Fixed banner dimensions in metres and prop mass in kilograms, plus an
   * optional scene id. The producer validates overrides against bands that leave
   * an exposed grip below the panel on each pole.
   */
  /** Optional fixed dimensions for a rectangular panel and two matching poles. */
  export interface IParams extends Partial<Record<ScenicParadeBannerDimension, number>> {
    /** Scene-unique id. The producer supplies a default when omitted. */
    id?: string;
  }
}
