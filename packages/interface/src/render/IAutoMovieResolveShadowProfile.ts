import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieLight } from "../scene/IAutoMovieLight";
import type { IAutoMovieSceneShadows } from "../scene/IAutoMovieSceneShadows";

/**
 * Pure shadow-policy inputs and the supported allocation/submission profile.
 * Inputs are borrowed for one synchronous call; outputs are newly owned facts.
 */
export namespace IAutoMovieResolveShadowProfile {
  /**
   * Resolve supported shadow allocation and submission multiplicity together.
   * One light owns one shadow map; a point light rasterizes six cube faces.
   * Directional and spot VSM add two fullscreen filtering triangles after their
   * one depth face. Area lights allocate no shadow map. Disabled and noncasting
   * lights therefore cost no shadow work. No camera culling reduces this
   * bound.
   *
   * Enabled point VSM is refused with the original light path before any
   * resource or fictitious work is priced. Scalar and light-shape admission
   * belong to their existing validators. A null policy, the policy of a scene
   * with no environment, draws no shadow map; callers with a renderer target
   * supply that target's effective policy.
   */
  export interface IProps {
    /**
     * Borrowed lights in source order; only explicitly true castShadow
     * participates.
     */
    lights: readonly Pick<IAutoMovieLight, "id" | "type" | "castShadow">[];
    /** Effective shadow policy, or null for a pass that draws no shadow map. */
    shadows: IAutoMovieSceneShadows | null;
  }

  /**
   * Resolve supported shadow allocation and submission multiplicity together.
   * One light owns one shadow map; a point light rasterizes six cube faces.
   * Directional and spot VSM add two fullscreen filtering triangles after their
   * one depth face. Area lights allocate no shadow map. Disabled and noncasting
   * lights therefore cost no shadow work. No camera culling reduces this
   * bound.
   *
   * Enabled point VSM is refused with the original light path before any
   * resource or fictitious work is priced. Scalar and light-shape admission
   * belong to their existing validators. A null policy, the policy of a scene
   * with no environment, draws no shadow map; callers with a renderer target
   * supply that target's effective policy.
   */
  export type IResult = IAutoMovieResult<IProfile, IAutoMovieConstraintError, null>;

  /** Supported effective policy and its casters in light order. */
  export interface IProfile {
    /** Effective global shadow enablement. A null policy is disabled. */
    enabled: boolean;
    /** Effective filtering mode. */
    type: "pcf" | "vsm";
    /** Casting lights. Empty on a disabled pass, and excludes area lights. */
    casters: ICaster[];
  }

  /** One shadow-casting light and the submissions its shadow map costs. */
  export interface ICaster {
    /** Authored light id, scoped by the caller's scene or resident. */
    light: string;
    /** Depth raster faces: six for a point light, one for directional or spot. */
    depthFaces: number;
    /** Fullscreen filtering submissions: two for VSM and zero for PCF. */
    filterDraws: number;
  }
}
