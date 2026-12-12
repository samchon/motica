import type { IAutoMovieColor } from "../color/IAutoMovieColor";
import type { IAutoMovieProceduralSurface } from "./IAutoMovieProceduralSurface";
import type { IAutoMovieSampleProceduralSurfaceObject } from "./IAutoMovieSampleProceduralSurfaceObject";
import type { IAutoMovieSampleProceduralSurfacePiece } from "./IAutoMovieSampleProceduralSurfacePiece";

/**
 * Input and result of the procedural surface sampler, the engine's CPU
 * reference of a procedural surface, which the renderer's fragment shader
 * mirrors.
 */
export namespace IAutoMovieSampleProceduralSurface {
  /**
   * Where to sample, selected by `type`: an object-space point for a surface
   * without `piece`, or a piece's UV0 and normal offset for a surface with one.
   * Each variant's surface type fixes that pairing.
   */
  export type IProps =
    | IAutoMovieSampleProceduralSurfaceObject
    | IAutoMovieSampleProceduralSurfacePiece;

  /** A procedural surface sampled at object-space points. */
  export interface IObjectSurface extends IAutoMovieProceduralSurface {
    /** An object surface has no pattern piece. */
    piece?: never;
  }

  /** A procedural surface sampled through one pattern piece. */
  export interface IPieceSurface extends IAutoMovieProceduralSurface {
    /** The pattern piece the UV0 sample maps through. */
    piece: IAutoMovieProceduralSurface.IPiece;
  }

  /** The uv object of {@link IAutoMovieSampleProceduralSurfacePiece}. */
  export interface IPieceUv {
    /** U coordinate. */
    u: number;

    /** V coordinate. */
    v: number;
  }

  /** The surface at the sample point. */
  export interface IResult {
    /** Linear base colour, interpolated between the surface's two colours. */
    color: IAutoMovieColor;

    /** Roughness, interpolated between the surface's two roughness values. */
    roughness: number;

    /** Height above the base surface in metres, `value × relief`. */
    height: number;

    /**
     * The kind's pattern value within [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    value: number;
  }
}
