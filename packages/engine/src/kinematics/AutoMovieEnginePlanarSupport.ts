import type {
  IAutoMovieConstraintError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { projectPlanarSupport } from "../internal/planar-support/projectPlanarSupport";

/** Place a four-link rigid chain on a horizontal support in its world YZ plane. */
export namespace AutoMovieEnginePlanarSupport {
  /** A closed interval. */
  export interface IBounds {
    readonly minimum: number;
    readonly maximum: number;
  }

  /** A cylindrical or capped link whose endpoints are its axis endpoints. */
  export interface ILink {
    readonly type: "cylinder" | "capsule";
    readonly length: number;
    readonly radius: number;
  }

  /** One value per link, ordered from the root to the supported end. */
  export interface ILinkValues<T> {
    readonly first: T;
    readonly second: T;
    readonly third: T;
    readonly fourth: T;
  }

  /** Directions of the two distal links from down toward world +Z. */
  export interface IPreferredDistal {
    readonly third: number;
    readonly fourth: number;
  }

  /** The root and endpoint of each consecutive link, in world metres. */
  export interface IChainPoints {
    readonly root: IAutoMovieVector3;
    readonly firstEnd: IAutoMovieVector3;
    readonly secondEnd: IAutoMovieVector3;
    readonly thirdEnd: IAutoMovieVector3;
    readonly terminal: IAutoMovieVector3;
  }

  /** The longitudinal range of the terminal endpoint, in world metres. */
  export interface ITerminal extends IBounds {
    /** Nominal world Z. Set both bounds to the same Z for a fixed plant. */
    readonly preferred: number;

    /** Height of the terminal surface above the floor during a transfer. */
    readonly lift?: number;
  }

  /** Geometry, native joint bounds and nominal pose for one support key. */
  export interface IProps {
    readonly root: IAutoMovieVector3;
    readonly links: ILinkValues<ILink>;

    /**
     * Radians from down toward +Z for the first joint, then successive differences.
     * Each interval spans at most one turn and may cross ±π.
     */
    readonly joints: ILinkValues<IBounds>;

    /** World Y of the floor, in metres. */
    readonly floor: number;

    readonly terminal: ITerminal;

    /** Nominal directions of the third and fourth links, in radians. */
    readonly preferred: IPreferredDistal;

    /** Sign of the first link's departure from the root-to-third-joint line. */
    readonly bend?: -1 | 1;
  }

  /** The five world joints, four link directions and selected proximal branch. */
  export interface IPose {
    readonly points: IChainPoints;
    readonly directions: ILinkValues<number>;
    readonly bend: -1 | 1;
  }

  /** An invalid input, excluded support region or unresolved search region. */
  export interface IError extends IAutoMovieConstraintError {
    readonly cause: "input" | "infeasible" | "resolution";
  }

  /**
   * Try the nominal pose first, then search bounded terminal positions and
   * angles near it. If the midpoint trials are unresolved, try exact contact
   * at the proximal angular bounds. Every returned pose respects the supplied joint intervals,
   * leaves every link above the floor and seats the terminal surface at the
   * requested height, to arithmetic roundoff. At the film's preparation
   * resolution or work budget, an unevaluated pose is reported as unresolved.
   *
   * @param props The placed root, rigid links, joint intervals and support.
   * @returns A feasible pose for this key, or the constraints that prevented it.
   */
  export function project(
    props: IProps,
  ): IAutoMovieResult<IPose, IError, null> {
    return projectPlanarSupport(props);
  }

  /**
   * Close one pose at the nominal Z and both nominal distal headings. Use this
   * constant-work operation to read between prepared keys on a known branch.
   * The pose must still satisfy the supplied intervals and support geometry.
   *
   * @param props The placed root, rigid links, known plant and distal headings.
   * @returns The analytic closure or the constraints that prevented it.
   */
  export function close(
    props: IProps,
  ): IAutoMovieResult<IPose, IError, null> {
    return projectPlanarSupport(props, false);
  }
}
