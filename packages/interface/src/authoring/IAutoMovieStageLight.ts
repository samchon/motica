import type { IAutoMovieColor } from "../color/IAutoMovieColor";
import type { IAutoMovieStageLightArea } from "./IAutoMovieStageLightArea";
import type { IAutoMovieStageLightDirectional } from "./IAutoMovieStageLightDirectional";
import type { IAutoMovieStageLightLegacyDirectional } from "./IAutoMovieStageLightLegacyDirectional";
import type { IAutoMovieStageLightPoint } from "./IAutoMovieStageLightPoint";
import type { IAutoMovieStageLightSpot } from "./IAutoMovieStageLightSpot";

/**
 * One physical light placed on the authored set.
 *
 * Each family takes exactly its own parameters: a field that cannot act on the
 * declared family is refused, not ignored. `stageScene` lowers the placement to
 * the scene light its `type` names, aiming local -Z along `direction` and
 * translating to `position`.
 */
export type IAutoMovieStageLight =
  | IAutoMovieStageLightDirectional
  | IAutoMovieStageLightPoint
  | IAutoMovieStageLightSpot
  | IAutoMovieStageLightArea;

/** Staging light variants and their accepted input spellings. */
export namespace IAutoMovieStageLight {
  /**
   * A tagged light, or the earlier directional spelling that omits `type`.
   * Lowering reads an omitted `type` as `directional`.
   */
  export type IInput =
    | IAutoMovieStageLight
    | IAutoMovieStageLightLegacyDirectional;

  /** Fields every staging light carries. */
  export interface IBase {
    /** Light identity, unique across every node of the stage. */
    node: string;

    /** Optional dramatic annotation for review; no engine stage reads it. */
    role?: "key" | "fill" | "rim" | "ambient" | "sun";

    /**
     * Linear light color with `r`, `g`, `b` in `[0, 1]` and `a` either `null`
     * or in `[0, 1]`; omitted means neutral white with `a: null`.
     */
    color?: IAutoMovieColor;

    /**
     * Finite non-negative intensity, lowered verbatim: lux for directional,
     * candela for point and spot, and nits for an area panel.
     *
     * @minimum 0
     */
    intensity: number;
  }
}
