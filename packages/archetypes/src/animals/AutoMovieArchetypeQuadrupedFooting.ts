import type {
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { IQuadrupedFootingSource } from "../internal/quadruped-footing/IQuadrupedFootingSource";
import type { QuadrupedFootingInterval } from "../internal/quadruped-footing/QuadrupedFootingInterval";
import type { QuadrupedFootingVerify } from "../internal/quadruped-footing/QuadrupedFootingVerify";
import { prepareQuadrupedFootingArchetype } from "../internal/quadruped-footing/prepareQuadrupedFootingArchetype";

/** Authored world footing evaluated against emitted rigid parts. */
export namespace AutoMovieArchetypeQuadrupedFooting {
  /** One bounded world plane, with slopes specified separately along +X and +Z. */
  export interface IPlane {
    /** Name carried in terrain errors. */
    id: string;
    /** A point on the plane in world metres. */
    origin: IAutoMovieVector3;
    /** Lower-closed, upper-open world X interval, metres. */
    x: QuadrupedFootingInterval;
    /** Lower-closed, upper-open world Z interval, metres. */
    z: QuadrupedFootingInterval;
    /** Metres gained along each corresponding horizontal world axis. */
    slope: IPlaneSlope;
    /** A yielding surface's sinkage under a loaded hoof; firm when absent. */
    yield?: IYield;
  }

  /** The slope object of {@link IPlane}. */
  export interface IPlaneSlope {
    /** Metres of rise per metre along world X. */
    x: number;

    /** Metres of rise per metre along world Z. */
    z: number;
  }

  /**
   * A yielding surface: sand, mud, bog or snow, and how deep a loaded hoof
   * sinks into it.
   */
  export interface IYield {
    /** The footing's material. */
    material: Material;
    /** How far a loaded hoof's sole sinks below the surface, metres. */
    depth: number;
    /** Where the depth comes from: a citation, or "authored". */
    source: string;
  }

  /** A yielding footing's material. */
  export type Material = "sand" | "mud" | "bog" | "snow";

  /** One physical pole as a capsule spanning world endpoints. */
  export interface IPole {
    /** Name carried in terrain errors. */
    id: string;
    /** Centre of the round start cap in world metres. */
    from: IAutoMovieVector3;
    /** Centre of the round end cap in world metres. */
    to: IAutoMovieVector3;
    /** Radius in metres. */
    radius: number;
  }

  /** Explicit world geometry supplied by the filmed scene. */
  export interface IScene {
    /**
     * Independently placed landing surfaces. The highest surface wins where
     * they overlap.
     */
    planes: readonly IPlane[];
    /** Optional active pole obstacles rendered by the authored scene. */
    poles?: readonly IPole[];
    /**
     * Authored extra swing height in metres, in addition to the selected gait
     * lift.
     */
    swingLift?: number;
  }

  /** One point and upward unit normal in the owner's common frame. */
  export interface ISurface {
    /** Contact-plane point in metres. */
    point: IAutoMovieVector3;
    /** Upward unit normal to that plane. */
    normal: IAutoMovieVector3;
  }

  /**
   * A projected model reference and terminal carrier established at one world
   * landing.
   */
  export interface ILanding extends ISurface {
    /** Named surface that owns the accepted landing. */
    surface: string;
    /**
     * The hoof's neutral orientation along the landing surface, with its route
     * heading.
     */
    rotation: IAutoMovieQuaternion;
    /**
     * How far the loaded sole sinks below the surface, metres; zero on firm
     * footing. The landing point is already that far down.
     */
    depth: number;
  }

  /** An admitted terrain guide used throughout one route. */
  export interface IPlan {
    /**
     * Authored extra swing height in metres, plus the deepest yielding
     * surface's sinkage, so a swinging hoof clears the displaced footing.
     */
    swingLift: number;
    /**
     * The admitted poles, world metres, which a swing lifts over where its hoof
     * crosses them.
     */
    poles: readonly IPole[];
    /** Find optional clearance geometry below the horizontal footprint. */
    surfaceAt: (point: IAutoMovieVector3) => ISurface | undefined;
    /** Require an authored surface for a committed hoof landing. */
    landing: (
      point: IAutoMovieVector3,
      rotation: IAutoMovieQuaternion,
    ) => AutoMovieArchetype.IAdmission<ILanding>;
    /**
     * Reject a currently emitted body whose solid geometry enters the named
     * terrain. Placement is a world translation and rotation with unit scale.
     */
    verify: QuadrupedFootingVerify;
  }

  /**
   * Snapshot the route's requested terrain for clearance, landings and pose
   * verification. A source model enables repeated verification of its own poses,
   * whose parts keep their order and have fixed geometry except for spans.
   */
  export function prepare(
    archetype: string,
    scene: IScene | undefined,
    sliding: boolean,
    source?: IQuadrupedFootingSource,
  ): AutoMovieArchetype.IAdmission<IPlan | undefined> {
    return prepareQuadrupedFootingArchetype(archetype, scene, sliding, source);
  }
}
