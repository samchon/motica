import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** Data and callback contracts shared by the ResolveFraming operations. */
export namespace IAutoMovieResolveFraming {
  /**
   * Each available subject's bounding sphere at the framed instant, by
   * subject id.
   */
  export type State = Readonly<Record<string, ISubjectBounds>>;

  /** One subject's bounding sphere. */
  export type ISubjectBounds = {
    /** Sphere centre, world metres. */
    center: IAutoMovieVector3;

    /** Sphere radius, metres. */
    radius: number;
  };

  /** A resolved camera. */
  export interface ICamera {
    /** Camera position, world metres. */
    position: IAutoMovieVector3;

    /** Look-at target, world metres. */
    target: IAutoMovieVector3;

    /** Vertical field of view, radians. */
    fieldOfView: number;

    /** Radius of the framed bounding sphere, metres. */
    radius: number;
  }

  /**
   * A camera framing the requested subjects. A refusal can retain a camera
   * framing the available subjects when at least one bound resolves.
   */
  export type IResult = IAutoMovieResult<
    ICamera,
    IAutoMovieConstraintError,
    ICamera | null
  >;
}
